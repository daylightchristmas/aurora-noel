// 极光圣诞树 · 摄像头手势识别（MediaPipe HandLandmarker，本地资源）
// 简化动作（只用拇指 + 食指）：捏合 🤏 = 聚成树（内部状态 fist），拇指食指张开比「7」= 散成 LOGO（内部状态 open）。
// 所有画面仅在本机浏览器内实时分析，不录制、不上传。

const VISION_URL = new URL('../vendor/mediapipe/vision_bundle.mjs', import.meta.url).href;
const WASM_DIR = new URL('../vendor/mediapipe/wasm/', import.meta.url).href;
const MODEL_URL = new URL('../vendor/mediapipe/hand_landmarker.task', import.meta.url).href;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));

/**
 * 只看拇指尖（4）与食指尖（8）之间的距离，用「食指到小指根部的手掌宽度」归一化，
 * 与手离镜头远近、手倾斜角度无关：
 *   距离很小（≤ 0.45 掌宽）→ 捏合 🤏 → 'fist'（聚成树）
 *   距离很大（≥ 0.90 掌宽）→ 拇指食指张开比「7」→ 'open'（散成 LOGO）
 *   中间区间 → 'none'（留出滞回空间，避免临界抖动）
 */
const PINCH_MAX = 0.45;
const OPEN_MIN = 0.9;
export function classifyHand(lm) {
  if (!lm || lm.length < 21) return 'none';
  const palm = dist(lm[5], lm[17]) || dist(lm[0], lm[9]) || 1e-6;
  const gap = dist(lm[4], lm[8]);
  if (palm < 1e-4) return 'none';
  const ratio = gap / palm;
  if (ratio <= PINCH_MAX) return 'fist';
  if (ratio >= OPEN_MIN) return 'open';
  return 'none';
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
      label = classifyHand(res.landmarks[0]);
    } else {
      label = 'nohand';
    }

    this._history.push({ label, hasHand });
    if (this._history.length > 4) this._history.shift();
    // 简化动作只有拇指 + 食指，特征区分度大：连续 2 帧一致立即切换（响应更快，手机上不再慢半拍）
    if (this._history.length < 2) return;
    const span = this._history.length;
    const count = (k) => this._history.reduce((n, h) => n + (h.label === k ? 1 : 0), 0);
    const last = this._history[span - 1].label;
    const prev = this._history[span - 2].label;
    const outOpen = count('open');
    const outFist = count('fist');
    let out;
    if (last === prev && (last === 'open' || last === 'fist')) out = last;
    else if (outOpen >= 3 && outOpen > outFist) out = 'open';
    else if (outFist >= 3 && outFist > outOpen) out = 'fist';
    else if (this._history.every((h) => !h.hasHand)) out = 'nohand';
    else if (this._history.some((h) => h.label === 'none' || h.hasHand)) out = 'unclear';
    else out = 'nohand';

    // 手还画面里但这一瞬判定不清时，保持上一次已识别的手势，避免散开 / 聚合状态闪回
    if (out === 'unclear' && (this._emitted === 'open' || this._emitted === 'fist')) return;

    if (out !== this._emitted) {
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
