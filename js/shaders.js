// 极光圣诞树 · 全部 GLSL 着色器（原创实现）
// 颜色 uniform 由 THREE.Color 以线性空间传入，最终由 OutputPass 做色调映射与 sRGB 输出。

export const DOME_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const DOME_FRAG = /* glsl */ `
precision highp float;

uniform float uTime;
uniform float uAurora;
uniform vec3 uTop;
uniform vec3 uBottom;
uniform vec3 uGlow;
uniform vec3 uAurA;
uniform vec3 uAurB;
uniform vec3 uAurC;

varying vec3 vDir;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  float az = atan(d.z, d.x);
  vec2 ring = vec2(cos(az), sin(az));

  // 夜空底色 + 地平线冷光
  vec3 col = mix(uBottom, uTop, smoothstep(-0.3, 0.7, h));
  col += uGlow * exp(-abs(h - 0.02) * 5.0) * 0.32;

  float t = uTime * 0.03;

  // 第一层极光帘：贴近地平线，清晰下缘 + 柔和竖向光柱
  float c1 = 0.060 + 0.045 * sin(az * 2.0 + t * 1.8) + 0.02 * sin(az * 5.0 - t * 2.6);
  float m1 = smoothstep(c1 - 0.085, c1 + 0.035, h) * smoothstep(c1 + 0.28, c1 + 0.05, h);
  m1 *= smoothstep(-0.045, 0.055, h);
  float n1 = noise(vec2(ring.x * 11.0 + t * 1.8, ring.y * 11.0 - t * 1.4));
  float rays1 = 0.30 + 0.70 * noise(vec2(ring.x * 17.0 + n1 * 2.0 + t * 2.0, ring.y * 17.0 - t * 1.5));
  float fine1 = 0.72 + 0.28 * noise(vec2(ring.x * 46.0, ring.y * 46.0 + h * 5.0 - t * 1.0));
  float streak1 = 0.40 + 0.60 * noise(vec2(ring.x * 6.0 + 11.0, ring.y * 6.0 + h * 2.2 - t * 1.8));
  col += mix(uAurA, uAurB, smoothstep(0.03, 0.26, h)) * m1 * rays1 * fine1 * (0.55 + 0.45 * streak1) * 0.58 * uAurora;

  // 第二层极光帘：更高、更薄，像被风拉开的纱
  float c2 = 0.135 + 0.045 * sin(az * 1.0 - t * 1.4 + 1.7) + 0.02 * sin(az * 3.0 + t * 2.0);
  float m2 = smoothstep(c2 - 0.075, c2 + 0.03, h) * smoothstep(c2 + 0.20, c2 + 0.04, h);
  m2 *= smoothstep(0.01, 0.10, h);
  float n2 = noise(vec2(ring.x * 9.0 - t * 1.6, ring.y * 9.0 + t * 1.4));
  float rays2 = 0.26 + 0.74 * noise(vec2(ring.x * 15.0 - n2 * 2.0 - t * 1.6, ring.y * 15.0 + t * 1.4));
  float fine2 = 0.72 + 0.28 * noise(vec2(ring.x * 42.0, ring.y * 42.0 + h * 5.0));
  col += mix(uAurB, uAurA, 0.35) * m2 * rays2 * fine2 * 0.42 * uAurora;

  // 第三层：点缀色薄纱
  float c3 = 0.082 + 0.035 * sin(az * 1.0 + 2.4 + t * 1.1) + 0.018 * sin(az * 4.0 - t * 1.6);
  float m3 = smoothstep(c3 - 0.08, c3 + 0.03, h) * smoothstep(c3 + 0.16, c3 + 0.04, h);
  float rays3 = 0.25 + 0.75 * noise(vec2(ring.x * 13.0 + 5.0, ring.y * 13.0 - t * 1.8));
  col += uAurC * m3 * rays3 * 0.22 * uAurora;

  // 星点：按球面弧长取样，避免出现横向拉丝
  float w = sqrt(max(0.0001, 1.0 - h * h));
  vec2 sp = vec2(az * w, h) * 44.0;
  vec2 cell = floor(sp);
  vec2 fp = fract(sp) - 0.5;
  float rnd = hash21(cell);
  vec2 jitter = vec2(hash21(cell + 3.1), hash21(cell + 7.7)) - 0.5;
  float star = step(0.978, rnd) * smoothstep(0.24, 0.0, length(fp - jitter * 0.5));
  star *= 0.55 + 0.45 * sin(uTime * (0.8 + rnd * 30.0) + rnd * 80.0);
  col += vec3(0.82, 0.92, 1.0) * star * smoothstep(0.04, 0.3, h) * 0.95;

  // 抖动，消除暗部色带
  col += (hash21(gl_FragCoord.xy + 17.0) - 0.5) * (1.0 / 255.0);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

export const TREE_VERT = /* glsl */ `
uniform float uTime;
uniform float uScatter;
uniform float uPixelRatio;
uniform float uSizeScale;
uniform vec3 uColLow;
uniform vec3 uColMid;
uniform vec3 uColHigh;
uniform vec3 uColAccent;
uniform float uAnchorY;
uniform float uLogoScale;

attribute vec3 aScatter;
attribute vec3 aLogoCol;
attribute vec4 aSeed;
attribute float aSize;
attribute float aKind;
attribute float aT;

varying vec3 vColor;
varying float vAlpha;
varying float vTw;

void main() {
  // 每颗粒子有独立的延迟，散开 / 聚合呈波浪式过渡
  float sRaw = clamp(uScatter * 1.55 - aSeed.x * 0.55, 0.0, 1.0);
  float s = sRaw * sRaw * (3.0 - 2.0 * sRaw);

  // 散开目标：Daylight LOGO 粒子广告牌。用相机右 / 上 / 后向量把 Logo 平面换算到世界坐标，
  // 因此无论视角怎么旋转、缩放，Logo 始终正对镜头、水平居中于树心高度。
  vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 camBack = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  vec3 logoPos = vec3(0.0, uAnchorY, 0.0)
    + camRight * (aScatter.x * uLogoScale)
    + camUp * (aScatter.y * uLogoScale)
    + camBack * (aScatter.z * uLogoScale);

  vec3 pos = mix(position, logoPos, s);

  // 只手过渡途中（0 < s < 1）做星云旋涡、切向甩出与漂浮；抵达 Logo 或回到树时都严格归位
  float arc = sin(3.14159265 * s);
  float ang = arc * (1.0 + aSeed.z * 1.8) + uTime * 0.9 * arc * (0.35 + aSeed.z);
  float ca = cos(ang);
  float sa = sin(ang);
  pos.xz = mat2(ca, -sa, sa, ca) * pos.xz;

  vec3 tangent = normalize(vec3(-position.z, 0.2 * (aSeed.y - 0.5) + 0.001, position.x) + 0.0001);
  pos += tangent * arc * (0.7 + aSeed.y * 1.5);

  pos += arc * 0.5 * vec3(
    sin(uTime * 0.50 + aSeed.w * 17.0 + aSeed.y * 9.0),
    cos(uTime * 0.43 + aSeed.z * 21.0),
    sin(uTime * 0.37 + aSeed.x * 25.0)
  );

  // 成形时的轻微呼吸摆动
  float sway = (1.0 - s) * (0.015 + aT * 0.075);
  pos.x += sin(uTime * 0.85 + aT * 5.0 + aSeed.w * 6.283) * sway;
  pos.z += cos(uTime * 0.75 + aT * 4.0 + aSeed.w * 5.1) * sway * 0.6;

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;

  float tw = 0.68 + 0.32 * sin(uTime * (0.8 + aSeed.z * 2.6) + aSeed.w * 37.0 + aT * 6.0);
  vTw = tw;

  vec3 base = mix(uColLow, uColMid, smoothstep(0.0, 0.60, aT));
  base = mix(base, uColHigh, smoothstep(0.50, 1.0, aT));
  if (aKind > 1.5) {
    base = uColAccent;
  } else if (aKind < 0.5) {
    base = mix(base, uColHigh, 0.32);
  }
  // 散开成形后切换为 LOGO 原始粒子颜色（采样自品牌图，略微提亮以抵消叠加损耗）
  float logoMix = smoothstep(0.45, 0.92, s);
  vColor = mix(base, aLogoCol * 1.55, logoMix);
  vAlpha = mix((aKind > 0.5 && aKind < 1.5) ? 0.62 : 1.0, 1.0, logoMix);

  float size = aSize * uSizeScale * uPixelRatio * (14.0 / max(1.0, -mv.z)) * mix(1.0, 1.3, s);
  gl_PointSize = clamp(size, 1.0, 44.0 * uPixelRatio);
}
`;

export const TREE_FRAG = /* glsl */ `
precision highp float;

uniform float uOpacity;

varying vec3 vColor;
varying float vAlpha;
varying float vTw;

void main() {
  vec2 pc = gl_PointCoord - 0.5;
  float d = length(pc) * 2.0;
  if (d > 1.0) discard;

  float core = pow(max(0.0, 1.0 - d), 2.4);
  float halo = pow(max(0.0, 1.0 - d), 1.2) * 0.35;
  float a = (core + halo) * vAlpha * uOpacity;

  vec3 col = vColor * (core * 1.55 + halo * 0.95) * (0.62 + 0.38 * vTw);
  gl_FragColor = vec4(col, a);
}
`;

export const SNOW_VERT = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
uniform float uSize;

attribute float aSpeed;
attribute float aPhase;

varying float vA;

void main() {
  vec3 p = position;
  p.y = mod(p.y - uTime * aSpeed, 16.0) - 0.4;
  p.x += sin(uTime * 0.30 + aPhase * 6.283) * 0.6;
  p.z += cos(uTime * 0.24 + aPhase * 5.1) * 0.4;

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  float sz = uSize * (0.55 + fract(aPhase * 7.13)) * uPixelRatio * (14.0 / max(1.0, -mv.z));
  gl_PointSize = clamp(sz, 1.0, 16.0 * uPixelRatio);
  vA = 0.25 + 0.40 * (0.5 + 0.5 * sin(uTime * 0.9 + aPhase * 41.0));
}
`;

export const SNOW_FRAG = /* glsl */ `
precision highp float;

uniform vec3 uColor;

varying float vA;

void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float a = pow(1.0 - d, 1.6) * vA;
  gl_FragColor = vec4(uColor * 1.1, a);
}
`;

export const GROUND_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const GROUND_FRAG = /* glsl */ `
precision highp float;

uniform float uTime;
uniform float uOpacity;
uniform vec3 uGlow;
uniform vec3 uAur;

varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec2 c = vUv - 0.5;
  float r = length(c) * 2.0;
  float ang = atan(c.y, c.x);
  float fade = smoothstep(1.0, 0.55, r);

  // 树根处的极光倒影
  float glow = exp(-r * 4.2) * 0.55;

  // 冰面同心涟漪
  float ripple = 0.5 + 0.5 * sin(r * 34.0 - uTime * 0.55 + sin(ang * 5.0 + uTime * 0.2) * 1.5);
  float rings = smoothstep(0.55, 1.0, ripple) * exp(-r * 2.4) * 0.35;

  // 碎冰纹理
  float breakup = noise(vec2(c.x * 5.0 + uTime * 0.04, c.y * 5.0 - uTime * 0.03));
  float sparks = pow(breakup, 3.0) * exp(-r * 2.8) * 0.55;

  vec3 col = mix(uGlow, uAur, smoothstep(0.10, 0.60, r)) * (glow + rings) + uGlow * sparks;
  gl_FragColor = vec4(col * fade * uOpacity, 1.0);
}
`;
