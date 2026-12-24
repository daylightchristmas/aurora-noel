// 极光圣诞树 · 桌面摄像头手势识别（MediaPipe HandLandmarker，本地资源）
// 张手 = 散开，握拳 = 聚合。所有画面仅在本机浏览器内实时分析，不录制、不上传。

const VISION_URL = new URL('../vendor/mediapipe/vision_bundle.mjs', import.meta.url).href;
const WASM_DIR = new URL('../vendor/mediapipe/wasm/', import.meta.url).href;
const MODEL_URL = new URL('../vendor/mediapipe/hand_landmarker.task', import.meta.url).href;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));

/**
 * 0=张开手掌 open / 1=握拳 fist / 2=无法判断 none
 * 使用「指尖到手腕的距离」和「指节到手腕的距离」比值判断手指是否伸直，
 * 不依赖画面方向，手倾斜或旋转时也较稳定。
 */
export function classifyHand(lm) {
  const wrist = lm[0];
  const scale = dist(wrist, lm[9]) || 1e-6;
  const fingers = [
    [5, 6, 7, 8],
    [9, 10, 11, 12],
    [13, 14, 15, 16],
    [17, 18, 19, 20],
  ];
  let extended = 0;
  for (const [mcp, pip, , tip] of fingers) {
    const dTip = dist(lm[tip], wrist);
    const dPip = dist(lm[pip], wrist);
    const dMcp = dist(lm[mcp], wrist);
    if (dTip > dPip * 1.18 && dTip > dMcp * 1.42) extended++;
  }
  const thumbOut = dist(lm[4], lm[5]) > scale * 0.82;

  if (extended >= 4) return 'open';
  if (extended === 3 && thumbOut) return 'open';
  if (extended <= 1 && !thumbOut) return 'fist';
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
          minHandDetectionConfidence: 0.6,
          minHandPresenceConfidence: 0.6,
          minTrackingConfidence: 0.55,
        });
      } catch (gpuErr) {
        // 部分集显 / 无 WebGL2 的环境无法用 GPU 推理，退回 CPU
        landmarker = await mod.HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.6,
          minHandPresenceConfidence: 0.6,
          minTrackingConfidence: 0.55,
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
    if (now - this._lastDetect < 45) return;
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

    this._history.push(label);
    if (this._history.length > 5) this._history.shift();

    let stable = null;
    if (this._history.length >= 5) {
      stable = this._history[0];
      for (const item of this._history) {
        if (item !== stable) { stable = null; break; }
      }
    }
    if (stable === null) return;

    let out;
    if (stable === 'open') out = 'open';
    else if (stable === 'fist') out = 'fist';
    else if (hasHand && stable === 'none') out = 'unclear';
    else out = 'nohand';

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
