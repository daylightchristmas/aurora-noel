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

// ------------------------------------------------------------ 内置旋律（原创八音盒小调）
// 这些曲目是本项目原创的简单旋律，由 js/chimes.js 用 Web Audio 现场合成，不需要任何音频文件；
// 纯享链接里只写一个 id（如 bgm=snowfall），客户打开即可听到，不经过服务器、不受上传文件缺失影响。
// lead: [音符名或 null(休止), 拍数]；chords: 每小节 1 或 2 个和弦（音符名数组）；beatsPerBar: 每小节拍数
export const BGM_TRACKS = {
  snowfall: {
    id: 'snowfall',
    name: '雪夜铃音',
    en: 'SNOWFALL CHIMES',
    desc: '4/4 舒缓',
    bpm: 76,
    beatsPerBar: 4,
    jingle: false,
    lead: [
      ['E5', 1], ['G5', 1], ['E5', 0.5], ['D5', 0.5], ['C5', 1],
      ['A4', 1], ['C5', 1], ['E5', 1], ['A5', 1],
      ['A5', 0.5], ['G5', 0.5], ['F5', 1], ['A5', 1], ['C6', 1],
      ['B5', 1], ['G5', 1], ['D5', 1], ['G5', 1],
      ['E5', 1.5], ['G5', 0.5], ['C6', 1], ['B5', 1],
      ['A5', 0.5], ['G5', 0.5], ['E5', 1], ['G5', 1], ['B5', 1],
      ['A5', 1], ['F5', 1], ['G5', 1], ['B5', 1],
      ['C6', 2], ['G5', 1], ['E5', 1],
    ],
    chords: [
      [['C4', 'E4', 'G4']],
      [['A3', 'C4', 'E4']],
      [['F3', 'A3', 'C4']],
      [['G3', 'B3', 'D4']],
      [['C4', 'E4', 'G4']],
      [['E3', 'G3', 'B3']],
      [['F3', 'A3', 'C4'], ['G3', 'B3', 'D4']],
      [['C4', 'E4', 'G4']],
    ],
  },
  waltz: {
    id: 'waltz',
    name: '壁炉圆舞',
    en: 'FIRESIDE WALTZ',
    desc: '3/4 圆舞',
    bpm: 92,
    beatsPerBar: 3,
    jingle: false,
    lead: [
      ['A5', 1], ['C6', 1], ['A5', 1],
      ['D5', 1], ['F5', 1], ['A5', 1],
      ['Bb5', 1], ['D6', 1], ['Bb5', 1],
      ['G5', 1], ['E5', 1], ['G5', 1],
      ['A5', 1.5], ['G5', 0.5], ['F5', 1],
      ['D5', 1], ['F5', 1], ['A5', 1],
      ['Bb5', 1], ['E5', 1], ['G5', 1],
      ['F5', 3],
    ],
    chords: [
      [['F3', 'A3', 'C4']],
      [['D3', 'F3', 'A3']],
      [['Bb3', 'D4', 'F4']],
      [['C4', 'E4', 'G4']],
      [['F3', 'A3', 'C4']],
      [['D3', 'F3', 'A3']],
      [['G3', 'Bb3', 'D4'], ['C4', 'E4', 'G4']],
      [['F3', 'A3', 'C4']],
    ],
  },
  sleigh: {
    id: 'sleigh',
    name: '星光滑步',
    en: 'STARLIGHT SLEIGH',
    desc: '4/4 雪橇铃',
    bpm: 112,
    beatsPerBar: 4,
    jingle: true,
    lead: [
      ['B4', 0.5], ['D5', 0.5], ['G5', 1], ['E5', 0.5], ['D5', 0.5], ['B4', 1],
      ['E5', 0.5], ['G5', 0.5], ['B5', 1], ['A5', 0.5], ['G5', 0.5], ['E5', 1],
      ['C5', 0.5], ['E5', 0.5], ['G5', 1], ['F#5', 0.5], ['E5', 0.5], ['D5', 1],
      ['D5', 0.5], ['F#5', 0.5], ['A5', 1], ['D6', 1], ['A5', 1],
      ['B5', 1], ['G5', 0.5], ['A5', 0.5], ['B5', 0.5], ['D6', 0.5], ['B5', 1],
      ['G5', 0.5], ['E5', 0.5], ['G5', 1], ['B5', 1], ['E5', 1],
      ['E5', 1], ['G5', 1], ['F#5', 1], ['A5', 1],
      ['G5', 2], ['B4', 1], ['D5', 1],
    ],
    chords: [
      [['G3', 'B3', 'D4']],
      [['E3', 'G3', 'B3']],
      [['C4', 'E4', 'G4']],
      [['D3', 'F#3', 'A3']],
      [['G3', 'B3', 'D4']],
      [['E3', 'G3', 'B3']],
      [['C4', 'E4', 'G4'], ['D3', 'F#3', 'A3']],
      [['G3', 'B3', 'D4']],
    ],
  },
};
export const BGM_ORDER = ['snowfall', 'waltz', 'sleigh'];

// ------------------------------------------------------------ 纯享页界面多语言
// 纯享链接默认英语（lang 省略即 en）；业务可在面板选默认语言，客户打开后也能在左下角切换。
// 只翻译界面按钮与眉题（FOR … · CHRISTMAS 2026）；两行祝福由业务自己填写，不做机器翻译。
export const PURE_LANGS = {
  en: {
    id: 'en', name: 'English', short: 'EN', htmlLang: 'en',
    eyebrow: (to) => (to ? `FOR ${to.toUpperCase()} · CHRISTMAS 2026` : 'MERRY CHRISTMAS · 2026'),
    scatter: 'Scatter the Lights', gather: 'Gather the Starlight',
    musicOn: 'Play Music', musicOff: 'Pause Music', lang: 'Language',
  },
  zh: {
    id: 'zh', name: '简体中文', short: '中文', htmlLang: 'zh-CN',
    eyebrow: (to) => (to ? `致 ${to} · 圣诞 2026` : '圣诞快乐 · 2026'),
    scatter: '让粒子散开', gather: '让星光聚成树',
    musicOn: '开启音乐', musicOff: '暂停音乐', lang: '语言',
  },
  es: {
    id: 'es', name: 'Español', short: 'ES', htmlLang: 'es',
    eyebrow: (to) => (to ? `PARA ${to.toUpperCase()} · NAVIDAD 2026` : 'FELIZ NAVIDAD · 2026'),
    scatter: 'Dispersar las luces', gather: 'Reunir las estrellas',
    musicOn: 'Activar música', musicOff: 'Pausar música', lang: 'Idioma',
  },
  it: {
    id: 'it', name: 'Italiano', short: 'IT', htmlLang: 'it',
    eyebrow: (to) => (to ? `PER ${to.toUpperCase()} · NATALE 2026` : 'BUON NATALE · 2026'),
    scatter: 'Disperdi le luci', gather: 'Raccogli le stelle',
    musicOn: 'Attiva musica', musicOff: 'Metti in pausa', lang: 'Lingua',
  },
  fr: {
    id: 'fr', name: 'Français', short: 'FR', htmlLang: 'fr',
    eyebrow: (to) => (to ? `POUR ${to.toUpperCase()} · NOËL 2026` : 'JOYEUX NOËL · 2026'),
    scatter: 'Disperser les lumières', gather: 'Rassembler les étoiles',
    musicOn: 'Activer la musique', musicOff: 'Pause musique', lang: 'Langue',
  },
  ar: {
    id: 'ar', name: 'العربية', short: 'AR', htmlLang: 'ar',
    eyebrow: (to) => (to ? `إلى ${to} · عيد الميلاد 2026` : 'عيد ميلاد سعيد · 2026'),
    scatter: 'بعثر الأضواء', gather: 'اجمع النجوم',
    musicOn: 'تشغيل الموسيقى', musicOff: 'إيقاف الموسيقى', lang: 'اللغة',
  },
};
export const PURE_LANG_ORDER = ['en', 'zh', 'es', 'it', 'fr', 'ar'];

export const DEFAULT_CONFIG = {
  theme: 'aurora',
  line1: '愿你的每一个冬夜',
  line2: '都有极光落在窗前',
  to: 'May',
  font: 'serif',
  fontSize: 50,
  color: '#eef8ff',
  bgm: 'snowfall', // 内置旋律 id；'' 表示不带音乐
  lang: 'en', // 纯享页默认界面语言（en / zh / es / it / fr / ar），默认英语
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
  if (typeof raw.bgm === 'string') out.bgm = BGM_TRACKS[raw.bgm] ? raw.bgm : '';
  if (typeof raw.lang === 'string' && PURE_LANGS[raw.lang]) out.lang = raw.lang;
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
  // 内置旋律只写 id，客户打开即可播放；'' 或不认识的值不写
  if (BGM_TRACKS[config.bgm]) p.set('bgm', config.bgm);
  // 纯享页默认语言：默认英语不写参数（旧链接也按英语）；非英语才带 lang
  if (config.lang && config.lang !== 'en' && PURE_LANGS[config.lang]) p.set('lang', config.lang);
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
      // 旧链接没有 bgm 参数时按「无音乐」处理，避免给历史链接凭空加声音
      bgm: p.get('bgm') ?? '',
      lang: p.get('lang') ?? 'en',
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
