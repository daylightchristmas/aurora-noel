// 极光圣诞树 · 配置、主题与分享链接编解码
// 所有主题均为本项目原创配色与命名，不取自任何上游项目。

export const MAX_PHOTOS = 6;
export const MAX_LEN = { line: 22, to: 18 };

export const THEMES = {
  aurora: {
    id: 'aurora',
    name: '冰雪极光',
    en: 'AURORA',
    orb: ['#7ef7ee', '#6b7dff', '#0c2b4a'],
    bgTop: '#030a1a',
    bgBottom: '#072235',
    bgGlow: '#1a6f9a',
    auroraA: '#3ef0d0',
    auroraB: '#7a6bff',
    auroraC: '#ff8fd8',
    auroraStrength: 1.0,
    colLow: '#1fc9c2',
    colMid: '#8af2ff',
    colHigh: '#ffffff',
    colAccent: '#ffe6ad',
    snow: '#d6f4ff',
    ground: '#49dcff',
    groundAccent: '#7a6bff',
    star: '#fff4d2',
    orn: ['#9fe9ff', '#f2fdff', '#ffd9a6', '#a99bff', '#ffffff'],
    lightA: '#49dcff',
    lightB: '#8f7bff',
    bloom: { strength: 0.5, radius: 0.5, threshold: 0.46 },
    ui: { accent: '#7df3ff', accent2: '#b8a6ff' },
  },
  gold: {
    id: 'gold',
    name: '经典鎏金',
    en: 'GILT',
    orb: ['#ffe2a1', '#ff9a4d', '#5a2a0d'],
    bgTop: '#0c0703',
    bgBottom: '#261307',
    bgGlow: '#7d4217',
    auroraA: '#ffc35c',
    auroraB: '#ff7a3c',
    auroraC: '#ffe9b0',
    auroraStrength: 0.88,
    colLow: '#c97a1e',
    colMid: '#ffd47a',
    colHigh: '#fff7e0',
    colAccent: '#ffb35c',
    snow: '#ffe9c2',
    ground: '#ffb04d',
    groundAccent: '#ff6b3c',
    star: '#fff1c9',
    orn: ['#ffd27a', '#fff3d1', '#c8892f', '#2fae86', '#ffe9b8'],
    lightA: '#ffb04d',
    lightB: '#ff6b3c',
    bloom: { strength: 0.46, radius: 0.48, threshold: 0.46 },
    ui: { accent: '#ffd27a', accent2: '#ff9d5c' },
  },
  rose: {
    id: 'rose',
    name: '粉色梦幻',
    en: 'BLUSH',
    orb: ['#ffc0e2', '#b18cff', '#4a1338'],
    bgTop: '#170612',
    bgBottom: '#36102c',
    bgGlow: '#8a2f63',
    auroraA: '#ff8fc7',
    auroraB: '#b18cff',
    auroraC: '#ffe0ad',
    auroraStrength: 0.95,
    colLow: '#e85fa6',
    colMid: '#ffb7dc',
    colHigh: '#fff2fa',
    colAccent: '#ffe7b0',
    snow: '#ffe6f5',
    ground: '#ff86c8',
    groundAccent: '#b18cff',
    star: '#fff0d8',
    orn: ['#ffc0e0', '#fff5fb', '#ffd9a0', '#c3a4ff', '#ff8fc7'],
    lightA: '#ff86c8',
    lightB: '#b18cff',
    bloom: { strength: 0.48, radius: 0.52, threshold: 0.46 },
    ui: { accent: '#ffa9d4', accent2: '#c5a4ff' },
  },
  oriental: {
    id: 'oriental',
    name: '东方新年',
    en: 'LACQUER',
    orb: ['#ffd06a', '#ff5b4d', '#5c130d'],
    bgTop: '#150303',
    bgBottom: '#320c09',
    bgGlow: '#8f2a17',
    auroraA: '#ff5f45',
    auroraB: '#ffb347',
    auroraC: '#ffe7b8',
    auroraStrength: 0.85,
    colLow: '#e23b2a',
    colMid: '#ff9a4a',
    colHigh: '#ffe9b8',
    colAccent: '#ffd76a',
    snow: '#ffe0c4',
    ground: '#ff7a45',
    groundAccent: '#ffb347',
    star: '#ffe7b0',
    orn: ['#ffd06a', '#ff5b4d', '#ffe9b8', '#e23b2e', '#ffb347'],
    lightA: '#ff6b45',
    lightB: '#ffb347',
    bloom: { strength: 0.48, radius: 0.48, threshold: 0.46 },
    ui: { accent: '#ffc46b', accent2: '#ff6f5c' },
  },
  cyber: {
    id: 'cyber',
    name: '赛博霓虹',
    en: 'NEON',
    orb: ['#5ff3ff', '#ff5ce8', '#240a4a'],
    bgTop: '#04010f',
    bgBottom: '#150533',
    bgGlow: '#3a1670',
    auroraA: '#ff3df2',
    auroraB: '#2ee6ff',
    auroraC: '#8a6bff',
    auroraStrength: 1.05,
    colLow: '#2fd6ff',
    colMid: '#7af9ff',
    colHigh: '#ffffff',
    colAccent: '#ff5ce8',
    snow: '#c9f7ff',
    ground: '#ff3df2',
    groundAccent: '#2ee6ff',
    star: '#f6ffff',
    orn: ['#3ff4ff', '#ff54e8', '#f4ff7a', '#a07bff', '#ffffff'],
    lightA: '#ff3df2',
    lightB: '#2ee6ff',
    bloom: { strength: 0.54, radius: 0.54, threshold: 0.44 },
    ui: { accent: '#5ff3ff', accent2: '#ff5ce8' },
  },
};

export const THEME_ORDER = ['aurora', 'gold', 'rose', 'oriental', 'cyber'];

// 全部使用系统字体栈：不加载网络字体，离线与国内网络环境下排版稳定。
export const FONTS = {
  serif: {
    name: '宋体雅致',
    en: 'Serif',
    stack: '"Noto Serif SC","Source Han Serif SC","Songti SC","STSong","SimSun","Georgia",serif',
  },
  sans: {
    name: '现代无衬线',
    en: 'Sans',
    stack: '"PingFang SC","Microsoft YaHei","Noto Sans SC","Helvetica Neue",Arial,sans-serif',
  },
  kai: {
    name: '楷体书法',
    en: 'Kai',
    stack: '"Kaiti SC","STKaiti","KaiTi","BiauKai","Noto Serif SC",serif',
  },
  round: {
    name: '圆体温柔',
    en: 'Rounded',
    stack: '"Yuanti SC","YouYuan","PingFang SC","Microsoft YaHei",sans-serif',
  },
  mono: {
    name: '等宽极客',
    en: 'Mono',
    stack: '"JetBrains Mono","Cascadia Code","SFMono-Regular",Consolas,"PingFang SC","Microsoft YaHei",monospace',
  },
};
export const FONT_ORDER = ['serif', 'sans', 'kai', 'round', 'mono'];

export const COLOR_PRESETS = [
  { name: '雪白', value: '#eef8ff' },
  { name: '冰蓝', value: '#9fe9ff' },
  { name: '暖金', value: '#ffe2ad' },
  { name: '樱粉', value: '#ffb3d6' },
  { name: '珊瑚', value: '#ff9b8a' },
  { name: '薄荷', value: '#b9ffdc' },
];

export const DEFAULT_CONFIG = {
  theme: 'aurora',
  line1: '愿你的每一个冬夜',
  line2: '都有极光落在窗前',
  to: 'May',
  font: 'serif',
  fontSize: 50,
  color: '#eef8ff',
};

export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

export function normalizeHex(hex) {
  if (typeof hex !== 'string') return null;
  let h = hex.trim();
  if (/^[0-9a-f]{6}$/i.test(h)) h = '#' + h;
  return /^#[0-9a-f]{6}$/i.test(h) ? h.toLowerCase() : null;
}

/** 只接受已知字段，保证本地存储 / 分享链接里的内容不会污染配置 */
export function sanitizeConfig(raw, base = DEFAULT_CONFIG) {
  const out = { ...base };
  if (!raw || typeof raw !== 'object') return out;
  if (typeof raw.theme === 'string' && THEMES[raw.theme]) out.theme = raw.theme;
  if (typeof raw.font === 'string' && FONTS[raw.font]) out.font = raw.font;
  if (typeof raw.line1 === 'string') out.line1 = raw.line1.replace(/[\r\n]/g, ' ').slice(0, MAX_LEN.line);
  if (typeof raw.line2 === 'string') out.line2 = raw.line2.replace(/[\r\n]/g, ' ').slice(0, MAX_LEN.line);
  if (typeof raw.to === 'string') out.to = raw.to.replace(/[\r\n]/g, ' ').slice(0, MAX_LEN.to);
  const fs = Number(raw.fontSize);
  if (Number.isFinite(fs)) out.fontSize = Math.round(clamp(fs, 28, 96));
  const color = normalizeHex(raw.color);
  if (color) out.color = color;
  return out;
}

const B64U = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function toBase64Url(b64) {
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  let s = str.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return s;
}

/** 只接受我们自己写出的紧凑 JPEG（data:image/jpeg;base64,…），其它一律丢弃 */
export function compactPhotoToToken(dataUrl) {
  if (typeof dataUrl !== 'string') return '';
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m || m[1].length > 60000) return '';
  return toBase64Url(m[1]);
}

/**
 * 生成分享用的 hash 参数（不含 #）
 * @param {object} config
 * @param {{ mode?: 'view', photos?: string[] }} [opts] view = 纯享模式（客户只可互动）；photos 为压缩后的 JPEG dataURL
 */
export function encodeShareConfig(config, opts = {}) {
  const p = new URLSearchParams();
  p.set('v', '1');
  p.set('theme', config.theme);
  p.set('l1', config.line1);
  p.set('l2', config.line2);
  p.set('to', config.to);
  p.set('font', config.font);
  p.set('size', String(config.fontSize));
  p.set('color', config.color.replace('#', ''));
  if (opts.mode === 'view') {
    p.set('mode', 'view');
    const tokens = (Array.isArray(opts.photos) ? opts.photos : [])
      .map(compactPhotoToToken)
      .filter(Boolean)
      .slice(0, MAX_PHOTOS);
    if (tokens.length) p.set('ph', tokens.join('.'));
  }
  return p.toString();
}

/** 解析分享链接 hash 的完整载荷；无效则返回 null */
export function decodeSharePayload(hash) {
  if (!hash || hash.length < 2) return null;
  try {
    const p = new URLSearchParams(hash.replace(/^#/, ''));
    const theme = p.get('theme');
    if (!theme || !THEMES[theme]) return null;
    const raw = {
      theme,
      line1: p.get('l1') ?? '',
      line2: p.get('l2') ?? '',
      to: p.get('to') ?? '',
      font: p.get('font') ?? DEFAULT_CONFIG.font,
      fontSize: p.get('size') ?? DEFAULT_CONFIG.fontSize,
      color: p.get('color') ?? DEFAULT_CONFIG.color,
    };
    if (!FONTS[raw.font]) raw.font = DEFAULT_CONFIG.font;
    const config = sanitizeConfig(raw, { ...DEFAULT_CONFIG, line1: '', line2: '', to: '' });
    const mode = p.get('mode') === 'view' ? 'view' : 'edit';
    let photos = [];
    if (mode === 'view' && p.get('ph')) {
      photos = p.get('ph')
        .split('.')
        .filter((t) => /^[A-Za-z0-9_-]{80,80000}$/.test(t))
        .slice(0, MAX_PHOTOS)
        .map((t) => `data:image/jpeg;base64,${fromBase64Url(t)}`);
    }
    return { config, mode, photos };
  } catch (err) {
    return null;
  }
}

/** 解析分享链接的 hash；无效则返回 null（仅返回配置，兼容旧调用） */
export function decodeShareConfig(hash) {
  const payload = decodeSharePayload(hash);
  return payload ? payload.config : null;
}

export function hexToRgba(hex, alpha = 1) {
  const h = normalizeHex(hex) || '#ffffff';
  const r = parseInt(h.slice(1, 3), 16);
  const g = parseInt(h.slice(3, 5), 16);
  const b = parseInt(h.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
