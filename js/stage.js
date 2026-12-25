// 极光圣诞树 · Three.js 场景（原创实现）
// 场景内容：极光穹顶 / 冰面倒影 / 飘雪 / 三股螺旋粒子树 / 玻璃挂球 / 四芒星 / 照片挂饰

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { MAX_PHOTOS, hexToRgba } from './config.js';
import {
  DOME_VERT, DOME_FRAG,
  TREE_VERT, TREE_FRAG,
  SNOW_VERT, SNOW_FRAG,
  GROUND_VERT, GROUND_FRAG,
} from './shaders.js';

const TREE_Y0 = 0.4;
const TREE_H = 7.0;
const TREE_R0 = 2.55;
const TREE_CENTER_Y = 4.48;
const TREE_SPAN_H = 8.7;
const TREE_SPAN_W = 6.1;
const STAR_Y = 7.58;
const ORN_COUNT_DESKTOP = 42;
const ORN_COUNT_MOBILE = 24;
// 照片挂饰：按实际张数把挂位均匀铺满整棵树 360°（前后左右都有，不再挤在一面）
// PHOTO_FRONT_ANGLE 对应初始相机方位（x=sinθ, z=cosθ；θ=0.16），保证正前方也有一张；
// 高度按错开的节奏分布，避免相邻角度在画面里叠在一起。
const PHOTO_FRONT_ANGLE = Math.PI / 2 - 0.16;
const PHOTO_T_PATTERN = [0.64, 0.34, 0.54, 0.25, 0.72, 0.42];
function photoSlotFor(index, total) {
  const n = Math.max(1, total || 1);
  return {
    a: PHOTO_FRONT_ANGLE + (index * Math.PI * 2) / n,
    t: PHOTO_T_PATTERN[index % PHOTO_T_PATTERN.length],
  };
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (cur, target, lambda, dt) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function radiusAt(t) {
  return TREE_R0 * Math.pow(Math.max(0, 1 - t), 0.92);
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image decode failed'));
    img.src = src;
  });
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function fourPointStar(ctx, cx, cy, outer, inner, rot, fill, glow) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = rot + (i * Math.PI) / 4;
    const r = i % 2 === 0 ? outer : inner;
    const px = cx + Math.cos(ang) * r;
    const py = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (glow) {
    ctx.shadowColor = glow.color;
    ctx.shadowBlur = glow.blur;
  }
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

export class AuroraStage {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{ theme: object, isMobile: boolean, onContextLost?: Function }} opts
   */
  constructor(canvas, opts) {
    this.canvas = canvas;
    this.theme = opts.theme;
    this.isMobile = !!opts.isMobile;
    this.count = this.isMobile ? 10000 : 24000;
    this.onContextLost = opts.onContextLost || (() => {});

    this.width = 1;
    this.height = 1;
    this.dprCap = this.isMobile ? 1.5 : 1.8;
    this.dpr = Math.min(window.devicePixelRatio || 1, this.dprCap);

    this.safeTop = 200;
    this.safeBottom = 80;
    this.fitRadius = 16;
    this.fitRadiusTarget = 16;
    this.fitTargetY = 5;
    this.fitTargetYTarget = 5;
    this._fitInit = false;

    this.scatter = 0;
    this.scatterTarget = 0;
    this.logoReady = false;
    this.logoAspect = 3.8;
    this.logoPromise = null;
    this.elapsed = 0;
    this.pointers = new Map();
    this._pinchDist = 0;
    this._dragging = false;
    this._lastInteract = performance.now() - 5000;
    this._perfAcc = 0;
    this._perfFrames = 0;
    this._dprDrops = 0;
    this._running = false;
    this._raf = 0;

    this.photoData = [];
    this.photoSprites = [];
    this._photoToken = 0;
    this._imgCache = new Map();

    this.orbit = {
      theta: 0.16, thetaTarget: 0.16,
      elev: 0.10, elevTarget: 0.10,
      zoom: 1, zoomTarget: 1,
    };

    this._setupRenderer();
    this._setupScene();
    this._setupEnvironment();
    this._buildDome();
    this._buildGround();
    this._buildSnow();
    this._buildTree();
    this._loadLogoPoints();
    this._buildOrnaments();
    this._buildStar();
    // 照片挂饰放在独立叠加场景中：在色调映射 / 泛光之后直接绘制，保证照片清晰不被泛光冲淡
    this.photoScene = new THREE.Scene();
    this.photoGroup = new THREE.Group();
    this.photoScene.add(this.photoGroup);
    this._setupComposer();
    this._bindControls();
    this.setTheme(this.theme);
  }

  // ---------------------------------------------------------------- setup

  _setupRenderer() {
    const renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      alpha: false,
      depth: true,
      stencil: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setClearColor(0x020810, 1);
    this.renderer = renderer;

    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.onContextLost();
    });
  }

  _setupScene() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
    this.camera.position.set(0, 6, 16);

    this.ambient = new THREE.AmbientLight(0xffffff, 0.5);
    this.keyLight = new THREE.DirectionalLight(0xffffff, 1.25);
    this.keyLight.position.set(6, 10, 8);
    this.pointA = new THREE.PointLight(0x49dcff, 16, 28, 2);
    this.pointA.position.set(0.5, 1.4, 3.4);
    this.pointB = new THREE.PointLight(0x8f7bff, 24, 32, 2);
    this.pointB.position.set(-4.6, 7.2, 2.4);
    this.scene.add(this.ambient, this.keyLight, this.pointA, this.pointB);
  }

  _setupEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.envRT = pmrem.fromScene(room, 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();
  }

  _buildDome() {
    const geo = new THREE.SphereGeometry(90, 48, 24);
    this.domeUniforms = {
      uTime: { value: 0 },
      uAurora: { value: 1 },
      uTop: { value: new THREE.Color('#030a1a') },
      uBottom: { value: new THREE.Color('#072235') },
      uGlow: { value: new THREE.Color('#1a6f9a') },
      uAurA: { value: new THREE.Color('#3ef0d0') },
      uAurB: { value: new THREE.Color('#7a6bff') },
      uAurC: { value: new THREE.Color('#ff8fd8') },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.domeUniforms,
      vertexShader: DOME_VERT,
      fragmentShader: DOME_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -100;
    this.dome = mesh;
    this.scene.add(mesh);
  }

  _buildGround() {
    const geo = new THREE.CircleGeometry(15, 96);
    geo.rotateX(-Math.PI / 2);
    this.groundUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uGlow: { value: new THREE.Color('#49dcff') },
      uAur: { value: new THREE.Color('#7a6bff') },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.groundUniforms,
      vertexShader: GROUND_VERT,
      fragmentShader: GROUND_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.015;
    mesh.renderOrder = -50;
    this.ground = mesh;
    this.scene.add(mesh);
  }

  _buildSnow() {
    const count = this.isMobile ? 450 : 900;
    const pos = new Float32Array(count * 3);
    const speed = new Float32Array(count);
    const phase = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 26;
      pos[i * 3 + 1] = Math.random() * 16;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 22;
      speed[i] = 0.7 + Math.random() * 1.3;
      phase[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));

    this.snowUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: this.dpr },
      uSize: { value: this.isMobile ? 1.9 : 1.55 },
      uColor: { value: new THREE.Color('#d6f4ff') },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.snowUniforms,
      vertexShader: SNOW_VERT,
      fragmentShader: SNOW_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = 3;
    this.snow = points;
    this.scene.add(points);
  }

  _buildTree() {
    const count = this.count;
    const spread = this.isMobile ? 0.62 : 1.0;
    const tree = new Float32Array(count * 3);
    const scatter = new Float32Array(count * 3);
    const seed = new Float32Array(count * 4);
    const size = new Float32Array(count);
    const kind = new Float32Array(count);
    const tArr = new Float32Array(count);
    const logoCol = new Float32Array(count * 3);
    logoCol.fill(1);

    const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.9;

    for (let i = 0; i < count; i++) {
      const rKind = Math.random();
      let isTrunk = false;
      let k = 1; // 0 灯带 / 1 树体 / 2 金粉点缀
      let t, theta, r, sz;

      if (rKind < 0.035) {
        // 树干微光（让树与冰面有连接感）
        isTrunk = true;
        k = 1;
        t = 0;
        theta = Math.random() * Math.PI * 2;
        r = 0.035 + Math.random() * 0.2;
        sz = 1.2 + Math.random() * 1.1;
      } else {
        // 面积加权采样：底部铺开、顶部收窄，圆锥剪影清晰
        t = Math.min(0.985, 1 - Math.sqrt(1 - Math.random()));
        if (rKind < 0.60) {
          // 三股螺旋灯带
          k = 0;
          const arm = i % 3;
          theta = t * Math.PI * 2 * 2.35 + arm * ((Math.PI * 2) / 3) + gauss() * 0.11;
          r = radiusAt(t) * (0.955 + Math.random() * 0.075);
          sz = 1.65 + Math.pow(Math.random(), 2.0) * 2.3;
        } else if (rKind < 0.91) {
          // 树体填充
          k = 1;
          theta = Math.random() * Math.PI * 2;
          r = radiusAt(t) * Math.sqrt(0.015 + Math.pow(Math.random(), 1.05) * 0.93);
          sz = 1.05 + Math.random() * 1.25;
        } else {
          // 金粉 / 高光粒子
          k = 2;
          theta = Math.random() * Math.PI * 2;
          r = radiusAt(t) * (0.90 + Math.random() * 0.14) + 0.02;
          sz = 2.3 + Math.pow(Math.random(), 1.6) * 3.0;
        }
      }

      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      const y = isTrunk ? 0.04 + Math.random() * 0.55 : TREE_Y0 + t * TREE_H;

      tree[i * 3] = x;
      tree[i * 3 + 1] = y;
      tree[i * 3 + 2] = z;

      // 散开目标：65% 形成三臂旋涡星云，其余是高层星云
      let sx, sy, sz2;
      if (Math.random() < 0.65) {
        const rr = 2.7 + Math.pow(Math.random(), 0.7) * 5.8;
        const a = (i % 3) * ((Math.PI * 2) / 3) + rr * 0.52 + gauss() * 0.28 + theta * 0.3;
        sx = Math.cos(a) * rr;
        sz2 = Math.sin(a) * rr;
        sy = 3.9 + gauss() * 1.05 + (Math.random() - 0.5) * 1.1;
      } else {
        const rr = 1.5 + Math.sqrt(Math.random()) * 7.2;
        const a = Math.random() * Math.PI * 2;
        sx = Math.cos(a) * rr;
        sz2 = Math.sin(a) * rr;
        sy = 0.6 + Math.random() * 8.2;
      }
      sx *= spread;
      sz2 *= spread;
      sy = 3.9 + (clamp(sy, 0.35, 10.2) - 3.9) * (this.isMobile ? 0.82 : 1.0);

      scatter[i * 3] = sx;
      scatter[i * 3 + 1] = sy;
      scatter[i * 3 + 2] = sz2;

      seed[i * 4] = Math.random();
      seed[i * 4 + 1] = Math.random();
      seed[i * 4 + 2] = Math.random();
      seed[i * 4 + 3] = Math.random();

      size[i] = sz;
      kind[i] = k;
      tArr[i] = isTrunk ? 0.02 : t;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(tree, 3));
    geo.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3));
    geo.setAttribute('aLogoCol', new THREE.BufferAttribute(logoCol, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
    geo.setAttribute('aT', new THREE.BufferAttribute(tArr, 1));

    this.treeUniforms = {
      uTime: { value: 0 },
      uScatter: { value: 0 },
      uPixelRatio: { value: this.dpr },
      uSizeScale: { value: this.isMobile ? 1.22 : 1.0 },
      uOpacity: { value: 1 },
      uColLow: { value: new THREE.Color('#1fc9c2') },
      uColMid: { value: new THREE.Color('#8af2ff') },
      uColHigh: { value: new THREE.Color('#ffffff') },
      uColAccent: { value: new THREE.Color('#ffe6ad') },
      uAnchorY: { value: 5 },
      uLogoScale: { value: 5.5 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.treeUniforms,
      vertexShader: TREE_VERT,
      fragmentShader: TREE_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = 1;
    this.tree = points;
    this.scene.add(points);
  }

  // 把品牌横版 LOGO（assets/logo.png）采样成粒子点云：散开后粒子拼成 Daylight LOGO；
  // 位置存归一化 Logo 平面坐标（x 宽 / y 高 0.5 为半高 / z 厚度），着色器里按相机基向量做成始终正对镜头的广告牌。
  _loadLogoPoints() {
    if (typeof Image === 'undefined' || typeof document === 'undefined') return;
    const img = new Image();
    this.logoPromise = new Promise((resolve) => {
      const finish = () => resolve();
      img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (!w || !h || !this.tree) return;
        const cvs = document.createElement('canvas');
        cvs.width = w;
        cvs.height = h;
        const ctx = cvs.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        const pts = [];
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const idx = (y * w + x) * 4;
            if (data[idx + 3] >= 96) pts.push(x, y, data[idx], data[idx + 1], data[idx + 2]);
          }
        }
        const n = pts.length / 5;
        if (n < 50) return;
        const count = this.count;
        const sc = new Float32Array(count * 3);
        const col = new Float32Array(count * 3);
        const color = new THREE.Color();
        for (let i = 0; i < count; i++) {
          const p = Math.floor(Math.random() * n) * 5;
          const px = pts[p] + (Math.random() - 0.5);
          const py = pts[p + 1] + (Math.random() - 0.5);
          sc[i * 3] = (px - w / 2) / h;
          sc[i * 3 + 1] = (h / 2 - py) / h;
          sc[i * 3 + 2] = (Math.random() - 0.5) * 0.5;
          color.setRGB(pts[p + 2] / 255, pts[p + 3] / 255, pts[p + 4] / 255, THREE.SRGBColorSpace);
          col[i * 3] = color.r;
          col[i * 3 + 1] = color.g;
          col[i * 3 + 2] = color.b;
        }
        const geo = this.tree.geometry;
        geo.attributes.aScatter.array.set(sc);
        geo.attributes.aScatter.needsUpdate = true;
        geo.attributes.aLogoCol.array.set(col);
        geo.attributes.aLogoCol.needsUpdate = true;
        this.logoAspect = w / h;
        this.logoReady = true;
      } catch (err) {
        console.warn('[logo]', err);
      }
      finish();
    };
    img.onerror = () => { finish(); /* 读不到 LOGO 时退回旧的星云散开形态 */ };
    img.src = new URL('../assets/logo.png', import.meta.url).href;
    });
  }

  _buildOrnaments() {
    const count = this.isMobile ? ORN_COUNT_MOBILE : ORN_COUNT_DESKTOP;
    const geo = new THREE.SphereGeometry(1, 18, 14);
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.35,
      roughness: 0.2,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
      envMapIntensity: 0.95,
      transparent: true,
      opacity: 1,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const t = 0.07 + Math.random() * 0.84;
      const a = Math.random() * Math.PI * 2;
      const r = radiusAt(t) * (0.965 + Math.random() * 0.07) + 0.06;
      const s = 0.075 + Math.pow(Math.random(), 1.6) * 0.125;
      dummy.position.set(Math.cos(a) * r, TREE_Y0 + t * TREE_H - s * 0.15, Math.sin(a) * r);
      dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      dummy.scale.set(s, s * (0.9 + Math.random() * 0.25), s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, new THREE.Color('#9fe9ff'));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    mesh.renderOrder = 0;
    this.ornaments = mesh;
    this.scene.add(mesh);
  }

  _buildStar() {
    this.starMaterial = new THREE.SpriteMaterial({
      map: this._makeStarTexture(this.theme),
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const sprite = new THREE.Sprite(this.starMaterial);
    sprite.position.set(0, STAR_Y, 0);
    sprite.scale.set(2.25, 2.25, 1);
    sprite.renderOrder = 8;
    sprite.frustumCulled = false;
    this.star = sprite;
    this.scene.add(sprite);
  }

  _setupComposer() {
    const composer = new EffectComposer(this.renderer);
    composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.5, 0.46);
    composer.addPass(this.bloomPass);
    composer.addPass(new OutputPass());
    this.composer = composer;
  }

  // ---------------------------------------------------------------- textures

  _makeStarTexture(theme) {
    const S = 512;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const x = c.getContext('2d');
    const cx = S / 2;

    const halo = x.createRadialGradient(cx, cx, 0, cx, cx, 256);
    halo.addColorStop(0, hexToRgba(theme.star, 1));
    halo.addColorStop(0.1, hexToRgba(theme.ui.accent, 0.62));
    halo.addColorStop(0.34, hexToRgba(theme.ui.accent, 0.15));
    halo.addColorStop(1, hexToRgba(theme.ui.accent, 0));
    x.fillStyle = halo;
    x.fillRect(0, 0, S, S);

    x.globalCompositeOperation = 'lighter';

    const gradMain = x.createRadialGradient(cx, cx, 0, cx, cx, 236);
    gradMain.addColorStop(0, '#ffffff');
    gradMain.addColorStop(0.22, hexToRgba(theme.star, 1));
    gradMain.addColorStop(0.62, hexToRgba(theme.ui.accent, 0.92));
    gradMain.addColorStop(1, hexToRgba(theme.ui.accent, 0.35));
    fourPointStar(x, cx, cx, 236, 19, -Math.PI / 2, gradMain, {
      color: hexToRgba(theme.ui.accent, 0.95),
      blur: 30,
    });

    const gradDiag = x.createRadialGradient(cx, cx, 0, cx, cx, 118);
    gradDiag.addColorStop(0, 'rgba(255,255,255,0.9)');
    gradDiag.addColorStop(0.5, hexToRgba(theme.ui.accent, 0.65));
    gradDiag.addColorStop(1, hexToRgba(theme.ui.accent, 0));
    fourPointStar(x, cx, cx, 118, 14, -Math.PI / 4, gradDiag, null);

    const core = x.createRadialGradient(cx, cx, 0, cx, cx, 26);
    core.addColorStop(0, 'rgba(255,255,255,1)');
    core.addColorStop(0.5, hexToRgba(theme.star, 0.9));
    core.addColorStop(1, hexToRgba(theme.ui.accent, 0));
    x.fillStyle = core;
    x.beginPath();
    x.arc(cx, cx, 26, 0, Math.PI * 2);
    x.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  _makeOrnamentTexture(img) {
    const S = 512;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const x = c.getContext('2d');
    const theme = this.theme;
    const cx = 256;
    const cy = 272;
    const R = 204;

    // 外发光
    const glow = x.createRadialGradient(cx, cy, R * 0.78, cx, cy, 254);
    glow.addColorStop(0, hexToRgba(theme.ui.accent, 0.42));
    glow.addColorStop(0.55, hexToRgba(theme.ui.accent, 0.14));
    glow.addColorStop(1, hexToRgba(theme.ui.accent, 0));
    x.fillStyle = glow;
    x.fillRect(0, 0, S, S);

    // 挂环
    x.strokeStyle = hexToRgba(theme.star, 0.95);
    x.lineWidth = 7;
    x.beginPath();
    x.arc(cx, 40, 15, 0, Math.PI * 2);
    x.stroke();

    // 金属挂帽
    const cap = x.createLinearGradient(cx - 34, 0, cx + 34, 0);
    cap.addColorStop(0, '#fff6dd');
    cap.addColorStop(0.45, theme.star);
    cap.addColorStop(1, '#b4873f');
    x.fillStyle = cap;
    roundRectPath(x, cx - 33, 54, 66, 48, 9);
    x.fill();
    x.fillStyle = 'rgba(70,40,10,.35)';
    x.fillRect(cx - 30, 88, 60, 4);

    // 金属外圈
    const ring = x.createLinearGradient(52, 68, 460, 476);
    ring.addColorStop(0, '#ffffff');
    ring.addColorStop(0.34, theme.star);
    ring.addColorStop(0.66, theme.ui.accent);
    ring.addColorStop(1, '#ffffff');
    x.save();
    x.shadowColor = hexToRgba(theme.ui.accent, 0.85);
    x.shadowBlur = 26;
    x.beginPath();
    x.arc(cx, cy, R, 0, Math.PI * 2);
    x.fillStyle = ring;
    x.fill();
    x.restore();

    // 内衬
    x.beginPath();
    x.arc(cx, cy, R - 13, 0, Math.PI * 2);
    x.fillStyle = '#0a1a2c';
    x.fill();

    // 照片
    const PR = R - 21;
    x.save();
    x.beginPath();
    x.arc(cx, cy, PR, 0, Math.PI * 2);
    x.clip();
    const s = Math.max((PR * 2) / img.width, (PR * 2) / img.height);
    const dw = img.width * s;
    const dh = img.height * s;
    x.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
    // 玻璃高光
    const sheen = x.createLinearGradient(cx - PR, cy - PR, cx + 40, cy + 50);
    sheen.addColorStop(0, 'rgba(255,255,255,0.30)');
    sheen.addColorStop(0.35, 'rgba(255,255,255,0.06)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = sheen;
    x.fillRect(cx - PR, cy - PR, PR * 2, PR * 2);
    x.restore();

    // 内描边
    x.beginPath();
    x.arc(cx, cy, PR, 0, Math.PI * 2);
    x.lineWidth = 5;
    x.strokeStyle = 'rgba(255,255,255,0.78)';
    x.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  // ---------------------------------------------------------------- theme

  setTheme(theme) {
    this.theme = theme;
    const d = this.domeUniforms;
    d.uTop.value.set(theme.bgTop);
    d.uBottom.value.set(theme.bgBottom);
    d.uGlow.value.set(theme.bgGlow);
    d.uAurA.value.set(theme.auroraA);
    d.uAurB.value.set(theme.auroraB);
    d.uAurC.value.set(theme.auroraC);
    d.uAurora.value = theme.auroraStrength;

    this.groundUniforms.uGlow.value.set(theme.ground);
    this.groundUniforms.uAur.value.set(theme.groundAccent);

    const t = this.treeUniforms;
    t.uColLow.value.set(theme.colLow);
    t.uColMid.value.set(theme.colMid);
    t.uColHigh.value.set(theme.colHigh);
    t.uColAccent.value.set(theme.colAccent);

    this.snowUniforms.uColor.value.set(theme.snow);

    // 树顶星
    const oldMap = this.starMaterial.map;
    this.starMaterial.map = this._makeStarTexture(theme);
    this.starMaterial.needsUpdate = true;
    if (oldMap) oldMap.dispose();

    // 挂球
    const col = new THREE.Color();
    for (let i = 0; i < this.ornaments.count; i++) {
      col.set(theme.orn[i % theme.orn.length]);
      this.ornaments.setColorAt(i, col);
    }
    this.ornaments.instanceColor.needsUpdate = true;
    this.ornaments.material.emissive = new THREE.Color(theme.ui.accent).multiplyScalar(0.12);
    this.ornaments.material.emissiveIntensity = 0.4;

    // 灯光
    this.pointA.color.set(theme.lightA);
    this.pointB.color.set(theme.lightB);

    // 泛光
    this.bloomPass.strength = theme.bloom.strength;
    this.bloomPass.radius = theme.bloom.radius;
    this.bloomPass.threshold = theme.bloom.threshold;

    // 照片挂饰描边跟随主题
    if (this.photoData.length) this._rebuildPhotosFromCache();
  }

  // ---------------------------------------------------------------- photos

  /** @param {string[]} dataUrls */
  async setPhotos(dataUrls) {
    this.photoData = (dataUrls || []).slice(0, MAX_PHOTOS);
    const token = ++this._photoToken;
    this._clearPhotoSprites();
    for (let i = 0; i < this.photoData.length; i++) {
      const url = this.photoData[i];
      let img = this._imgCache.get(url);
      if (!img) {
        try {
          img = await loadImage(url);
        } catch (err) {
          continue;
        }
        this._imgCache.set(url, img);
      }
      if (token !== this._photoToken) return;
      this._addPhotoSprite(img, i);
    }
  }

  _rebuildPhotosFromCache() {
    if (!this.photoData.length) return;
    this._photoToken++;
    this._clearPhotoSprites();
    for (let i = 0; i < this.photoData.length; i++) {
      const img = this._imgCache.get(this.photoData[i]);
      if (img) this._addPhotoSprite(img, i);
    }
  }

  _addPhotoSprite(img, index) {
    const slot = photoSlotFor(index, this.photoData.length);
    const rad = radiusAt(slot.t) + 0.36;
    const tex = this._makeOrnamentTexture(img);
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      fog: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(Math.cos(slot.a) * rad, TREE_Y0 + slot.t * TREE_H + 0.08, Math.sin(slot.a) * rad);
    sprite.scale.set(1.4, 1.4, 1);
    sprite.renderOrder = 0;
    sprite.userData.baseScale = 1.4;
    sprite.userData.angle = slot.a;
    sprite.userData.t = slot.t;
    sprite.userData.facing = 0;
    sprite.userData.photoIndex = index;
    this.photoSprites.push(sprite);
    this.photoGroup.add(sprite);
  }

  // 纯享页点击照片挂饰预览：把每个可见挂饰投影到屏幕，按中心距离与屏幕半径做命中判定。
  // 用屏幕距离而不是射线拾取，触屏上更容易点中；只认当前朝向镜头且已显现（未散开）的挂饰。
  _photoScreenPoint(sp, rect) {
    const v = this._scratchV || (this._scratchV = new THREE.Vector3());
    v.copy(sp.position).project(this.camera);
    if (v.z < -1 || v.z > 1) return null;
    const x = (v.x * 0.5 + 0.5) * rect.width;
    const y = (-v.y * 0.5 + 0.5) * rect.height;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const dist = this.camera.position.distanceTo(sp.position);
    const pxPerWorld = rect.height / (2 * tanHalf * Math.max(0.1, dist));
    const r = Math.max(22, sp.scale.x * pxPerWorld * 0.6);
    return { x, y, r };
  }

  /** 返回当前可见照片挂饰在视口内的屏幕坐标与命中半径（验收与调试用） */
  getPhotoScreenPoints() {
    const rect = this.canvas.getBoundingClientRect();
    const out = [];
    this.photoSprites.forEach((sp, i) => {
      if (!sp.visible || sp.material.opacity < 0.35) return;
      const p = this._photoScreenPoint(sp, rect);
      if (!p) return;
      out.push({
        sprite: i,
        index: sp.userData.photoIndex == null ? i : sp.userData.photoIndex,
        x: +(rect.left + p.x).toFixed(1),
        y: +(rect.top + p.y).toFixed(1),
        r: +p.r.toFixed(1),
      });
    });
    return out;
  }

  /** 视口坐标命中哪张照片挂饰；未命中返回 -1 */
  pickPhoto(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    let best = -1;
    let bestD = Infinity;
    this.photoSprites.forEach((sp, i) => {
      if (!sp.visible || sp.material.opacity < 0.35) return;
      const p = this._photoScreenPoint(sp, rect);
      if (!p) return;
      const d = Math.hypot(px - p.x, py - p.y);
      if (d <= p.r && d < bestD) {
        bestD = d;
        best = sp.userData.photoIndex == null ? i : sp.userData.photoIndex;
      }
    });
    return best;
  }

  /** 调试/验收用：返回每张照片挂饰的方位、高度、朝向与当前不透明度 */
  getPhotoInfo() {
    return this.photoSprites.map((sp) => ({
      angle: +(((sp.userData.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)).toFixed(4),
      t: sp.userData.t,
      x: +sp.position.x.toFixed(3),
      y: +sp.position.y.toFixed(3),
      z: +sp.position.z.toFixed(3),
      facing: +(sp.userData.facing || 0).toFixed(3),
      opacity: +sp.material.opacity.toFixed(3),
      visible: !!sp.visible,
    }));
  }

  _clearPhotoSprites() {
    for (const sp of this.photoSprites) {
      this.photoGroup.remove(sp);
      if (sp.material.map) sp.material.map.dispose();
      sp.material.dispose();
    }
    this.photoSprites = [];
  }

  // ---------------------------------------------------------------- controls

  _bindControls() {
    const el = this.canvas;

    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this._dragging = true;
      this._lastInteract = performance.now();
      if (this.pointers.size === 2) {
        const pts = [...this.pointers.values()];
        this._pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      } else {
        this._pinchDist = 0;
      }
      this.canvas.classList.add('grabbing');
    });

    el.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (this.pointers.size >= 2) {
        const pts = [...this.pointers.values()];
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this._pinchDist > 0 && dist > 0) {
          this.orbit.zoomTarget = clamp(this.orbit.zoomTarget * (this._pinchDist / dist), 0.6, 1.8);
        }
        this._pinchDist = dist;
      } else {
        this.orbit.thetaTarget -= dx * 0.0056;
        this.orbit.elevTarget = clamp(this.orbit.elevTarget + dy * 0.0032, -0.1, 0.85);
      }
      this._lastInteract = performance.now();
    });

    const release = (e) => {
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) this._pinchDist = 0;
      if (this.pointers.size === 0) {
        this._dragging = false;
        this.canvas.classList.remove('grabbing');
      }
      this._lastInteract = performance.now();
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);

    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.orbit.zoomTarget = clamp(this.orbit.zoomTarget * Math.exp(e.deltaY * 0.0011), 0.6, 1.8);
      this._lastInteract = performance.now();
    }, { passive: false });

    window.addEventListener('blur', () => {
      this.pointers.clear();
      this._pinchDist = 0;
      this._dragging = false;
      this.canvas.classList.remove('grabbing');
    });
  }

  resetView() {
    this.orbit.thetaTarget = 0.16;
    this.orbit.elevTarget = 0.10;
    this.orbit.zoomTarget = 1;
    this._lastInteract = performance.now();
  }

  // ---------------------------------------------------------------- layout

  setSafeArea(top, bottom) {
    this.safeTop = clamp(top, 0, this.height * 0.5);
    this.safeBottom = clamp(bottom, 0, this.height * 0.4);
    this._computeFit();
  }

  resize(w, h) {
    this.width = Math.max(1, w);
    this.height = Math.max(1, h);
    this._applySize();
    const top = clamp(this.safeTop, 0, h * 0.5);
    const bottom = clamp(this.safeBottom, 0, h * 0.4);
    this.safeTop = top;
    this.safeBottom = bottom;
    this._computeFit();
  }

  _applySize() {
    const { width: w, height: h, dpr } = this;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.treeUniforms.uPixelRatio.value = dpr;
    this.snowUniforms.uPixelRatio.value = dpr;
  }

  _computeFit() {
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const usableH = Math.max(200, this.height - this.safeTop - this.safeBottom);
    const usableW = Math.max(200, this.width - (this.isMobile ? 26 : 72));
    const scale = Math.min(usableH / TREE_SPAN_H, usableW / TREE_SPAN_W);
    const visibleH = this.height / scale;
    const r = visibleH / (2 * tanHalf);
    const centerScreenY = this.safeTop + usableH / 2;
    const targetY = TREE_CENTER_Y + (centerScreenY - this.height / 2) / scale;
    this.fitRadiusTarget = r;
    this.fitTargetYTarget = clamp(targetY, 4.0, 6.6);
    if (!this._fitInit) {
      this._fitInit = true;
      this.fitRadius = r;
      this.fitTargetY = this.fitTargetYTarget;
    }
  }

  // ---------------------------------------------------------------- loop

  start() {
    if (this._running) return;
    this._running = true;
    this._last = performance.now();
    const loop = (now) => {
      if (!this._running) return;
      this._raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0.001, (now - this._last) / 1000));
      this._last = now;
      this.elapsed += dt;
      this._tick(dt);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    this._running = false;
    cancelAnimationFrame(this._raf);
  }

  setScatterTarget(v) {
    this.scatterTarget = clamp(v, 0, 1);
  }

  snapScatter(v) {
    this.scatter = clamp(v, 0, 1);
    this.scatterTarget = this.scatter;
    this.treeUniforms.uScatter.value = this.scatter;
  }

  _tick(dt) {
    const o = this.orbit;

    // 散开 / 聚合缓动
    this.scatter = damp(this.scatter, this.scatterTarget, 3.1, dt);
    if (Math.abs(this.scatter - this.scatterTarget) < 0.0005) this.scatter = this.scatterTarget;

    // 自动旋转（交互后暂停片刻）
    if (!this._dragging && performance.now() - this._lastInteract > 2600) {
      o.thetaTarget += dt * 0.055;
    }
    o.theta = damp(o.theta, o.thetaTarget, 9, dt);
    o.elev = damp(o.elev, o.elevTarget, 9, dt);
    o.zoom = damp(o.zoom, o.zoomTarget, 8, dt);

    // 相机自适应取景
    this.fitRadius = damp(this.fitRadius, this.fitRadiusTarget, 4.5, dt);
    this.fitTargetY = damp(this.fitTargetY, this.fitTargetYTarget, 4.5, dt);
    const r = this.fitRadius * o.zoom;
    const ce = Math.cos(o.elev);
    this.camera.position.set(
      r * ce * Math.sin(o.theta),
      this.fitTargetY + r * Math.sin(o.elev),
      r * ce * Math.cos(o.theta),
    );
    this.camera.lookAt(0, this.fitTargetY, 0);

    // LOGO 广告牌：按当前视距与视口比例自适应缩放，始终完整落在画面内
    const logoDist = Math.hypot(
      this.camera.position.x,
      this.camera.position.y - this.fitTargetY,
      this.camera.position.z,
    );
    const visH = 2 * logoDist * Math.tan((this.camera.fov * Math.PI) / 360);
    const visW = visH * this.camera.aspect;
    const la = this.logoAspect || 3.8;
    this.treeUniforms.uAnchorY.value = this.fitTargetY;
    this.treeUniforms.uLogoScale.value = Math.min((visW * 0.70) / la, visH * 0.5);

    // 时间 uniform
    const t = this.elapsed;
    this.domeUniforms.uTime.value = t;
    this.groundUniforms.uTime.value = t;
    this.snowUniforms.uTime.value = t;
    this.treeUniforms.uTime.value = t;
    this.treeUniforms.uScatter.value = this.scatter;

    // 穹顶跟随相机，保证永远包住视点
    this.dome.position.copy(this.camera.position);

    // 随散开度隐藏挂球、照片、树顶星逐渐变暗
    const fade = smoothstep(0.06, 0.48, this.scatter);
    const ornMat = this.ornaments.material;
    ornMat.opacity = 1 - fade;
    this.ornaments.visible = ornMat.opacity > 0.02;
    // 照片沿树身 360° 分布：朝向镜头的一侧最亮最大；绕到背面后仍有约一半透明度透出（树是半透明粒子，
    // 背面挂饰像隔着一层玻璃），随相机旋转平滑过渡，避免背面照片“凭空贴到树前”。
    const camX = this.camera.position.x;
    const camZ = this.camera.position.z;
    const camR = Math.hypot(camX, camZ) || 1;
    for (const sp of this.photoSprites) {
      const p = sp.position;
      const pr = Math.hypot(p.x, p.z) || 1;
      const facing = (p.x * camX + p.z * camZ) / (pr * camR); // 1 正对镜头，-1 正背面
      const depth = smoothstep(-0.35, 0.25, facing);
      const scatterFade = 1 - clamp(this.scatter * 1.9, 0, 1);
      sp.material.opacity = scatterFade * (0.5 + 0.5 * depth);
      sp.visible = sp.material.opacity > 0.02;
      sp.userData.facing = facing;
      const s = sp.userData.baseScale * (0.9 + 0.1 * depth) * (1 + fade * 0.1);
      sp.scale.set(s, s, 1);
    }

    const pulse = 1 + 0.045 * Math.sin(t * 2.1) + 0.02 * Math.sin(t * 5.3);
    const starScale = 2.25 * pulse;
    this.star.scale.set(starScale, starScale, 1);
    this.star.position.y = STAR_Y + fade * 0.35;
    this.star.material.rotation = Math.sin(t * 0.5) * 0.05;
    this.star.material.opacity = 1 - fade * 0.62;

    this.groundUniforms.uOpacity.value = 1 - fade * 0.35;

    // 帧率过低时自动降低渲染分辨率（最多两档）
    if (t > 6) {
      this._perfAcc += dt;
      this._perfFrames++;
      if (this._perfFrames >= 180) {
        const avg = this._perfAcc / this._perfFrames;
        if (avg > 0.034 && this.dpr > 1.01 && this._dprDrops < 2) {
          this.dpr = Math.max(1, this.dpr - 0.5);
          this._dprDrops++;
          this._applySize();
        }
        this._perfAcc = 0;
        this._perfFrames = 0;
      }
    }

    this._renderFrame();
  }

  _renderFrame() {
    this.composer.render();

    // 第二层：照片挂饰叠加（不参与泛光与色调映射）
    let anyVisible = false;
    for (const sp of this.photoSprites) {
      if (sp.visible && sp.material.opacity > 0.02) { anyVisible = true; break; }
    }
    if (anyVisible) {
      const r = this.renderer;
      const prevAutoClear = r.autoClear;
      r.autoClear = false;
      r.setRenderTarget(null);
      r.clearDepth();
      r.render(this.photoScene, this.camera);
      r.autoClear = prevAutoClear;
    }
  }

  /** 立即渲染一帧并返回 WebGL 画布（用于 PNG 导出） */
  captureCanvas() {
    this._renderFrame();
    return this.renderer.domElement;
  }
}
