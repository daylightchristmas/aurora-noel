// 极光圣诞树 · 摄像头手势识别（MediaPipe HandLandmarker，本地资源）
// 两个动作：掌心正对镜头张开手掌 = 散成 LOGO（内部状态 open）；握拳 = 聚成树（内部状态 fist）。
// 张开手掌必须「掌心向前」（手背朝镜头不算），握拳不限正反。
// 所有画面仅在本机浏览器内实时分析，不录制、不上传。

const VISION_URL = new URL('../vendor/mediapipe/vision_bundle.mjs', import.meta.url).href;
const WASM_DIR = new URL('../vendor/mediapipe/wasm/', import.meta.url).href;
const MODEL_URL = new URL('../vendor/mediapipe/hand_landmarker.task', import.meta.url).href;

/**
 * 从 21 个关键点提取稳定特征（与手离镜头远近无关）：
 *   ext        = 四指中伸直的手指数（指尖离手腕明显比近端指节远、也离掌指关节更远）
 *   palmFacing = 掌心是否朝向镜头（由手腕-食指根-小指根构成的掌面法线方向判定；
 *                MediaPipe 的左右手标签按「自拍镜像画面」训练，本页喂的是原始未镜像帧，
 *                所以原始帧里真实右手会被标为 Left，据此换算掌心朝向）
 * aspect = 画面宽高比（x/y 归一化尺度不同，做各向异性校正）
 */
export function handMetrics(lm, aspect = 1, handedness = '') {
  if (!lm || lm.length < 21) return null;
  const d = (a, b) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
  const palm = Math.max(d(lm[5], lm[17]), d(lm[0], lm[9]), 1e-6);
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

  // 掌面法线（z 分量）：v1 = 手腕→食指根，v2 = 手腕→小指根，Nz = v1 × v2
  const v1x = (lm[5].x - lm[0].x) * aspect;
  const v1y = lm[5].y - lm[0].y;
  const v2x = (lm[17].x - lm[0].x) * aspect;
  const v2y = lm[17].y - lm[0].y;
  const nz = v1x * v2y - v1y * v2x;
  const area = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  const facing = area > 1e-9 ? nz / area : 0; // sin(夹角)，>0.25 说明掌面明显朝向镜头或背离镜头
  let palmFacing;
  if (handedness === 'Left') palmFacing = facing > 0.25; // 原始帧里的 Left = 真实右手：掌心向前时法线为正
  else if (handedness === 'Right') palmFacing = facing < -0.25; // 原始帧里的 Right = 真实左手
  else palmFacing = Math.abs(facing) > 0.25; // 左右手标签缺失时放宽，只要手是摊开正对镜头即可
  return { ext, idxExt, palm, gap: d(lm[4], lm[8]), facing, palmFacing };
}

/**
 * 判定：
 *   - 握拳：四指里 3 根以上收拢（ext ≤ 1）→ 'fist'（聚成树），正反面都认
 *   - 掌心向前张开手掌：四指里 3 根以上伸直（ext ≥ 3）且掌心朝向镜头 → 'open'（散成 LOGO）
 *   - 其余（手背朝镜头张开、半握、比 3 等）→ 'none'，保持上一次状态不切换
 */
export function classifyHand(lm, aspect = 1, handedness = '') {
  const m = handMetrics(lm, aspect, handedness);
  if (!m) return 'none';
  if (m.ext <= 1) return 'fist';
  if (m.ext >= 3 && m.palmFacing) return 'open';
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
      const aspect = video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 1;
      const hs = (res.handednesses || res.handedness || [])[0];
      const hd = hs && hs[0] ? (hs[0].categoryName || '') : '';
      label = classifyHand(res.landmarks[0], aspect, hd);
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
