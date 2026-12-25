// 纯享页 · 手势玩法指引（3D 粒子模拟动画）
// 模拟：拇指食指张开比「7」→ 圣诞树散成 LOGO 粒子；拇指食指捏合 → 粒子聚回圣诞树。
// 用纯 Canvas 2D + 手写透视投影实现（不额外占用 WebGL 上下文），只在指引弹窗打开时运行。

const TAU = Math.PI * 2;
const CYCLE = 8200; // 一轮动画时长（毫秒）
const STEPS = ['open', 'fist'];

function rngFrom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// 预先渲染好的发光粒子贴图（加法混合叠出发光点）
function glowSprite(rgb) {
  const size = 32;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.26, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.8)`);
  g.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  return c;
}

const smooth = (u) => u * u * (3 - 2 * u);

export class GestureGuide {
  constructor({ root, canvas, titleEl, openEl, fistEl, closeBtn }) {
    this.root = root;
    this.canvas = canvas;
    this.titleEl = titleEl;
    this.openEl = openEl;
    this.fistEl = fistEl;
    this.closeBtn = closeBtn;

    this._ctx = canvas ? canvas.getContext('2d') : null;
    this._raf = 0;
    this._elapsed = 0;
    this._last = 0;
    this._cw = 0;
    this._ch = 0;
    this._dpr = 1;
    this._bg = null;
    this._active = null;
    this._reduced = false;
    try {
      this._reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (err) { /* ignore */ }

    this._sprites = [
      glowSprite([35, 205, 198]), // 0 青绿
      glowSprite([138, 242, 255]), // 1 冰蓝
      glowSprite([255, 255, 255]), // 2 亮白
      glowSprite([255, 214, 138]), // 3 暖金
      glowSprite([176, 168, 255]), // 4 星云紫
    ];

    // 粒子：树（螺旋灯带 + 树体填充 + 金色点缀）与散开（三臂旋涡星云）两套坐标
    const rand = rngFrom(20261225);
    const gauss = () => (rand() + rand() + rand() - 1.5) * 0.9;
    const N = 320;
    this._pts = [];
    for (let i = 0; i < N; i++) {
      const rk = rand();
      let tr, tt, ty, tz, sz, spr;
      if (rk < 0.6) {
        // 螺旋灯带
        tt = 1 - Math.sqrt(rand());
        const theta = tt * TAU * 2.1 + (i % 3) * (TAU / 3) + gauss() * 0.12;
        const rad = (1 - tt) * 0.94;
        tr = Math.cos(theta) * rad;
        tz = Math.sin(theta) * rad;
        ty = -1.25 + tt * 2.5;
        sz = 1.55 + rand() * 0.9;
        spr = rand() < 0.5 ? 0 : 1;
      } else if (rk < 0.93) {
        // 树体填充
        tt = 1 - Math.sqrt(rand());
        const theta = rand() * TAU;
        const rad = (1 - tt) * Math.sqrt(0.02 + rand() * 0.9);
        tr = Math.cos(theta) * rad;
        tz = Math.sin(theta) * rad;
        ty = -1.25 + tt * 2.5;
        sz = 1.1 + rand() * 0.7;
        spr = 1;
      } else {
        // 金色点缀
        tt = 1 - Math.sqrt(rand());
        const theta = rand() * TAU;
        const rad = (1 - tt) * 1.02;
        tr = Math.cos(theta) * rad;
        tz = Math.sin(theta) * rad;
        ty = -1.25 + tt * 2.5;
        sz = 2.2 + rand() * 1.0;
        spr = 3;
      }

      // 散开目标：三臂旋涡星云
      const rr = 0.5 + Math.pow(rand(), 0.8) * 1.2;
      const a = (i % 3) * (TAU / 3) + rr * 1.9 + gauss() * 0.32;
      const sx = Math.cos(a) * rr;
      const sz2 = Math.sin(a) * rr;
      const sy = -0.5 + gauss() * 0.42 + rr * 0.22;

      this._pts.push({
        tx: tr, ty, tz,
        sx, sy, sz: sz2,
        size: sz,
        treeSpr: spr,
        cloudSpr: rand() < 0.45 ? 4 : (rand() < 0.55 ? 1 : 2),
        phase: rand() * TAU,
        speed: 0.6 + rand() * 0.8,
      });
    }
  }

  setDict(dict) {
    const d = dict || {};
    const help = d.gHelp || 'How it works';
    const strip = (s, fb) => (typeof s === 'string' && s.replace(/^[^\p{L}\p{N}]+/u, '').trim()) || fb;
    if (this.titleEl) this.titleEl.textContent = help;
    // 步骤文案用现成的 15 语言 gOpen / gFist（去掉开头的 emoji，弹窗里用单独的大手掌图标）
    if (this.openEl) this.openEl.textContent = strip(d.gOpen, 'Open thumb & index (7) · Logo');
    if (this.fistEl) this.fistEl.textContent = strip(d.gFist, 'Pinch · Tree');
    if (this.closeBtn) {
      this.closeBtn.setAttribute('aria-label', d.gClose || 'Close');
      this.closeBtn.title = d.gClose || 'Close';
    }
    if (this.root) this.root.setAttribute('aria-label', help);
  }

  isOpen() {
    return !!(this.root && !this.root.hidden);
  }

  _run() {
    cancelAnimationFrame(this._raf);
    this._last = performance.now();
    const tick = (now) => {
      if (!this.isOpen()) return;
      const dt = Math.min(100, Math.max(0, now - this._last));
      this._last = now;
      this._elapsed += dt;
      this.draw(this._elapsed);
      this._raf = requestAnimationFrame(tick);
    };
    this._raf = requestAnimationFrame(tick);
  }

  open() {
    if (!this.root || !this._ctx) return;
    this.root.hidden = false;
    this._elapsed = 0;
    this._active = null;
    this._applyActive('');
    // 用户主动点开「?」想看的就是动作演示，始终播放完整动画（不因系统「减少动态效果」退化成静帧）
    this._resize();
    this.draw(0);
    this._run();
    try { this.closeBtn.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
  }

  /** 点击步骤卡片：直接跳到对应演示阶段（open 树散成粒子 / fist 粒子聚回树） */
  jumpTo(phase) {
    if (!this.root || !this._ctx) return;
    if (this.isOpen()) {
      this._elapsed = phase === 'fist' ? 4600 : 1200;
      this._last = performance.now();
      this.draw(this._elapsed);
      if (!this._raf) this._run();
    }
  }

  close() {
    if (!this.root) return;
    cancelAnimationFrame(this._raf);
    this._raf = 0;
    this.root.hidden = true;
    this._active = null;
    this._applyActive('');
  }

  _applyActive(active) {
    if (active === this._active) return;
    this._active = active;
    for (const el of STEPS) {
      const node = el === 'open' ? this.openEl : this.fistEl;
      const wrap = node && node.closest ? node.closest('.gg-step') : null;
      if (wrap) wrap.classList.toggle('is-active', active === el);
    }
    // 当前阶段对应的大手掌标（弹窗内）由 .gg-step 高亮表示
  }

  _resize() {
    const c = this.canvas;
    const rect = c.getBoundingClientRect();
    const cw = Math.max(1, Math.round(rect.width));
    const ch = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cw === this._cw && ch === this._ch && dpr === this._dpr) return;
    this._cw = cw;
    this._ch = ch;
    this._dpr = dpr;
    c.width = Math.round(cw * dpr);
    c.height = Math.round(ch * dpr);
    const x = this._ctx;
    const g = x.createLinearGradient(0, 0, 0, ch);
    g.addColorStop(0, '#071528');
    g.addColorStop(0.55, '#04101e');
    g.addColorStop(1, '#020812');
    this._bg = g;
  }

  draw(elapsed) {
    const ctx = this._ctx;
    if (!ctx || !this.canvas) return;
    this._resize();
    const w = this._cw;
    const h = this._ch;
    if (!w || !h) return;
    const dpr = this._dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = this._bg || '#04101e';
    ctx.fillRect(0, 0, w, h);

    // 中央柔光
    const halo = ctx.createRadialGradient(w / 2, h * 0.52, 0, w / 2, h * 0.52, Math.max(w, h) * 0.55);
    halo.addColorStop(0, 'rgba(90, 205, 235, 0.16)');
    halo.addColorStop(0.55, 'rgba(90, 140, 235, 0.06)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    // 时间轴：树 → 张手（树散成粒子）→ 握拳（粒子聚成树）
    const lt = elapsed % CYCLE;
    let s = 0;
    let active = '';
    if (lt < 1200) {
      s = 0;
      active = '';
    } else if (lt < 2600) {
      s = smooth((lt - 1200) / 1400);
      active = 'open';
    } else if (lt < 4600) {
      s = 1;
      active = 'open';
    } else if (lt < 6000) {
      s = 1 - smooth((lt - 4600) / 1400);
      active = 'fist';
    } else {
      s = 0;
      active = 'fist';
    }
    this._applyActive(active);

    const cx = w / 2;
    const cy = h * 0.52;
    const k = Math.min(w * 0.30, h * 0.34);
    const angY = elapsed * 0.00048 + 0.4;
    const tilt = -0.3;
    const cyA = Math.cos(angY);
    const syA = Math.sin(angY);
    const cxA = Math.cos(tilt);
    const sxA = Math.sin(tilt);
    const cloudMix = smooth(Math.min(1, Math.max(0, (s - 0.35) / 0.5)));

    ctx.globalCompositeOperation = 'lighter';
    const sprites = this._sprites;
    for (const p of this._pts) {
      const x = p.tx + (p.sx - p.tx) * s;
      const y = p.ty + (p.sy - p.ty) * s;
      const z = p.tz + (p.sz - p.tz) * s;

      // 绕 Y 轴旋转，再做一点俯视倾斜
      const X = x * cyA - z * syA;
      const Z0 = x * syA + z * cyA;
      const Yr = y * cxA - Z0 * sxA;
      const Zr = y * sxA + Z0 * cxA;
      const persp = 3.6 / (3.6 + Zr);
      const px = cx + X * persp * k * 1.28;
      const py = cy - Yr * persp * k;

      const tw = 0.72 + 0.28 * Math.sin(elapsed * 0.0032 * p.speed + p.phase);
      const alpha = Math.max(0, Math.min(1, (0.42 + 0.5 * persp) * tw));
      const r = p.size * persp * (k / 90) * (1.15 + cloudMix * 0.25);
      const spr = cloudMix > 0.5 ? p.cloudSpr : p.treeSpr;
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprites[spr], px - r, py - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}
