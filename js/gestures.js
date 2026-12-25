// 极光圣诞树 · 摄像头手势识别（MediaPipe HandLandmarker，本地资源）
// 简化动作（以拇指 + 食指为主，兼容旧手势）：
//   捏合 🤏 / 握拳 → 聚成树（内部状态 fist）
//   拇指食指张开比「7」/ 张开手掌 → 散成 LOGO（内部状态 open）
// 所有画面仅在本机浏览器内实时分析，不录制、不上传。

const VISION_URL = new URL('../vendor/mediapipe/vision_bundle.mjs', import.meta.url).href;
const WASM_DIR = new URL('../vendor/mediapipe/wasm/', import.meta.url).href;
const MODEL_URL = new URL('../vendor/mediapipe/hand_landmarker.task', import.meta.url).href;

/**
 * 从 21 个关键点里提取两个稳定特征（与手离镜头远近、手掌旋转无关）：
 *   ratio = 拇指尖(4)–食指尖(8) 距离 / 手掌宽度（食指根 5 – 小指根 17，退化时用 0–9）
 *   ext   = 四指中伸直的手指数（指尖离手腕明显比近端指节远）
 *   idxExt= 食指是否伸直（用于识别比「7」）
 * aspect = 画面宽高比（x/y 归一化尺度不同，做各向异性校正）
 */
export function handMetrics(lm, aspect = 1) {
  if (!lm || lm.length < 21) return null;
  const d = (a, b) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
  const gap = d(lm[4], lm[8]);
  const palm = Math.max(d(lm[5], lm[17]), d(lm[0], lm[9]), 1e-6);
  const ratio = gap / palm;
  const fingers = [[5, 6, 8], [9, 10, 12], [13, 14, 16], [17, 18, 20]];
  let ext = 0;
  let idxExt = false;
  fingers.forEach(([mcp, pip, tip], i) => {
    const straight = d(lm[tip], lm[0]) > d(lm[pip], lm[0]) * 1.06 && d(lm[tip], lm[mcp]) > d(lm[pip], lm[mcp]) * 1.02;
    if (straight) {
      ext++;
      if (i === 0) idxExt = true;
    }
  });
  return { ratio, ext, idxExt, palm, gap };
}

/**
 * 判定尽量宽松、不留死区：只要画面里检测到手，就一定会归到「树」或「LOGO」之一。
 *   - 捏合（拇食指靠拢，ratio ≤ 0.5）→ 'fist'（聚成树）
 *   - 握拳 / 四指收拢且食指未伸直 → 'fist'（聚成树，兼容旧握拳习惯）
 *   - 其余（食指伸直 = 比「7」/ 多指张开 / 张开手掌）→ 'open'（散成 LOGO）
 */
export const PINCH_MAX = 0.5;
export const OPEN_MIN = 0.5;
export function classifyHand(lm, aspect = 1) {
  const m = handMetrics(lm, aspect);
  if (!m) return 'none';
  if (m.ratio <= PINCH_MAX) return 'fist';
  if (!m.idxExt && m.ext <= 1) return 'fist';
  return 'open';
}

export class GestureController {
  /**
   * @param {{ video: HTMLVideoElement, onState: (s: string) => void, onReady?: Function, onError?: Function }} opts
   * onState 取值: 'starting' | 'open' | 'fist' | 'unclear' | 'nohand'
   */
  constructor(opts) {
    this.video = opts.video;
    this.onState = opts.onState || (() => {});
    this.onReady = opts.onReady || (() => {});
    this.onError = opts.onError || (() => {});

    this.active = false;
    this.starting = false;
    this.stream = null;
    this.landmarker = null;
    this._raf = 0;
    this._history = [];
    this._emitted = '';
    this._lastDetect = 0;
    this._lastVideoTime = -1;
    this._stage = 'camera';
    this._alive = false;
  }

  async start() {
    if (this.active || this.starting) return;
    this.starting = true;
    this._alive = true;
    this._history = [];
    this._emitted = '';
    this.onState('starting');

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        const err = new Error('getUserMedia unavailable');
        err.name = 'NotSupportedError';
        throw err;
      }

      this._stage = 'camera';
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 24 },
        },
      });
      if (!this._alive) {
        stream.getTracks().forEach((t) => t.stop());
        this.starting = false;
        return;
      }
      this.stream = stream;
      this.video.srcObject = stream;
      this.video.muted = true;
      this.video.playsInline = true;
      try { await this.video.play(); } catch (err) { /* 自动播放被拦截时仍可逐帧检测 */ }

      this._stage = 'model';
      const mod = await import(/* webpackIgnore: true */ VISION_URL);
      const vision = await mod.FilesetResolver.forVisionTasks(WASM_DIR);

      let landmarker = null;
      try {
        landmarker = await mod.HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.35,
          minHandPresenceConfidence: 0.35,
          minTrackingConfidence: 0.3,
        });
      } catch (gpuErr) {
        // 部分集显 / 无 WebGL2 的环境无法用 GPU 推理，退回 CPU
        landmarker = await mod.HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.35,
          minHandPresenceConfidence: 0.35,
          minTrackingConfidence: 0.3,
        });
      }

      if (!this._alive) {
        try { landmarker.close(); } catch (err) { /* ignore */ }
        this.starting = false;
        this.stop();
        return;
      }

      this.landmarker = landmarker;
      this.active = true;
      this.starting = false;
      this.onReady();
      this._loop();
    } catch (err) {
      this.starting = false;
      if (!this._alive) {
        // 用户在启动过程中主动关闭，不视为错误
        this.stop();
        return;
      }
      try { err.stage = this._stage; } catch (e) { /* ignore */ }
      this.stop();
      this.onError(err);
    }
  }

  _loop = () => {
    if (!this.active) return;
    this._raf = requestAnimationFrame(this._loop);

    const video = this.video;
    if (!video || video.readyState < 2 || !video.videoWidth) return;
    if (video.currentTime === this._lastVideoTime) return;

    const now = performance.now();
    if (now - this._lastDetect < 33) return;
    this._lastDetect = now;
    this._lastVideoTime = video.currentTime;

    let res;
    try {
      res = this.landmarker.detectForVideo(video, now);
    } catch (err) {
      this._fail(err);
      return;
    }

    let label;
    let hasHand = false;
    if (res && res.landmarks && res.landmarks.length > 0) {
      hasHand = true;
      const aspect = video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 1;
      label = classifyHand(res.landmarks[0], aspect);
    } else {
      label = 'nohand';
    }

    this._history.push({ label, hasHand });
    if (this._history.length > 5) this._history.shift();
    if (this._history.length < 2) return;

    // 去抖但不丢识别：
    //  - 新动作连续 2 帧一致立即切换（约 80ms）；只有单帧抖动时保持当前状态
    //  - 画面里手还在、但这一瞬没看清（none / nohand）时保持上一次手势，避免状态闪回
    //  - 尚未识别过手势时，按是否看到手给出 nohand / unclear（仅用于提示文案）
    const last = this._history[this._history.length - 1].label;
    const prev = this._history[this._history.length - 2].label;
    let out;
    if (last === 'open' || last === 'fist') {
      out = last === this._emitted || prev === last ? last : this._emitted;
    } else if (this._emitted === 'open' || this._emitted === 'fist') {
      out = this._emitted;
    } else {
      const anyHand = this._history.some((h) => h.hasHand);
      out = anyHand ? 'unclear' : 'nohand';
    }

    if (out && out !== this._emitted) {
      this._emitted = out;
      this.onState(out);
    }
  };

  _fail(err) {
    this.stop();
    try { err.stage = 'runtime'; } catch (e) { /* ignore */ }
    this.onError(err);
  }

  stop() {
    this._alive = false;
    this.active = false;
    this.starting = false;
    cancelAnimationFrame(this._raf);
    this._raf = 0;
    this._history = [];
    this._emitted = '';
    this._lastVideoTime = -1;

    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.video) {
      try { this.video.pause(); } catch (err) { /* ignore */ }
      this.video.srcObject = null;
    }
    if (this.landmarker) {
      try { this.landmarker.close(); } catch (err) { /* ignore */ }
      this.landmarker = null;
    }
  }
}
