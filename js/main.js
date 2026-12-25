// Daylight Furniture · 极光圣诞树（Aurora Noel）— 应用入口
// 负责：配置 / 界面状态 / 分享链接 / PNG 导出 / 本机照片与音乐存储 / 手势控制衔接

import {
  THEMES, THEME_ORDER, FONTS, FONT_ORDER, COLOR_PRESETS, DEFAULT_CONFIG,
  BGM_TRACKS, BGM_ORDER, PURE_LANGS, PURE_LANG_ORDER,
  MAX_PHOTOS, MAX_LEN,
  sanitizeConfig, encodeShareConfig, decodeSharePayload, compactPhotoToToken, hexToRgba, normalizeHex, clamp,
} from './config.js?v=20261225d';
import { AuroraStage } from './stage.js';
import { GestureController } from './gestures.js?v=20261225d';
import { GestureGuide } from './gesture-guide.js?v=20261225d';
import { ChimePlayer } from './chimes.js';
import {
  SHARE_OWNER, SHARE_REPO,
  shareIdFromHash, isShareId, fetchShareDoc, buildShareDoc, makeShareId, uploadShareDoc, deleteShareDoc,
  getShareToken, setShareToken, clearShareToken, looksLikeGithubToken, checkShareToken, guessPureLang,
  hasShareRelay, uploadShareViaRelay, deleteShareViaRelay, setupTokenFromHash,
} from './cloud-share.js';

const $ = (id) => document.getElementById(id);

let config = { ...DEFAULT_CONFIG };
let stage = null;
let isMobile = false;
let scatterState = 0; // 0 = 聚合为树, 1 = 散开为星云
let photos = [];
let music = null; // { name, blob, url }
let gesture = null;
let gestureOn = false;
let gestureLastState = ''; // 最近一次手势识别结果（用于判断是否需要提示“未检测到手”）
let gestureRecognized = false; // 本次开启后是否至少识别到过一次有效手势
let gestureGuide = null; // 纯享页手势玩法指引弹窗（3D 粒子模拟动画）
let audio = null;
let chime = null; // ChimePlayer：现场合成内置旋律（按需创建，首次播放必须在用户手势里）
let activePlay = null; // 'file'（本机上传的音频）| 'bgm'（内置旋律）| null
let volume = 0.6;
let toastTimer = 0;
let saveTimer = 0;
let shareUrlValue = '';
let pureUrlValue = '';
let pureIncludedCount = 0;
// 纯享模式（mode=view）：客户只看到 3D 场景、祝福与照片挂饰，只能与树互动，没有任何编辑入口
let pureMode = false;
let purePhotos = [];
let pureLang = 'en'; // 纯享页界面语言：默认英语，客户可在左下角切换（15 种，见 PURE_LANG_ORDER）
let photoPreviewIndex = -1; // 纯享页当前放大预览的照片下标
let shortShare = null; // 刚生成的云端短链：{ id, sha, dk?, url, included }（经共享中转时 dk 为删除密钥）
let shortLinkMode = false; // 当前页面是否由云端短链打开（#s=<id>）
let setupLinkApplied = ''; // 本页由一键配置链接（#setup=<token>）打开时保存成功的令牌（仅用于提示尾号）
// 从一键配置链接进入过的会话（sessionStorage，只影响当前标签页）：分享弹层只保留「生成分享链接」板块，
// 隐藏「生成一键配置链接」与「短链设置（GitHub 令牌）」；直接打开原始链接的会话不受影响
const SETUP_SESSION_KEY = 'aurora.share.fromSetup';
let setupLinkSession = false;
try { setupLinkSession = sessionStorage.getItem(SETUP_SESSION_KEY) === '1'; } catch (err) { /* ignore */ }
const PURE_URL_MAX = 8000; // 离线内联版链接压到 8,000 字符内（原 4.6 万 → 1/6 左右），客户更容易点开

// ------------------------------------------------------------------ 基础工具

function showToast(message, ms = 2600) {
  const el = $('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

function getAudio() {
  if (audio) return audio;
  audio = new Audio();
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = volume;

  audio.addEventListener('play', () => {
    activePlay = 'file';
    $('musicState').textContent = '正在播放';
    $('btnMusicPlay').textContent = '❚❚';
    $('btnMusicPlay').setAttribute('aria-label', '暂停背景音乐');
    $('btnMusic').classList.add('playing');
  });
  audio.addEventListener('pause', () => {
    if (music) $('musicState').textContent = '已暂停';
    $('btnMusicPlay').textContent = '▶';
    $('btnMusicPlay').setAttribute('aria-label', '播放背景音乐');
    $('btnMusic').classList.remove('playing');
  });
  audio.addEventListener('error', () => {
    if (!music) return;
    $('musicState').textContent = '加载失败 · 请更换文件';
    $('btnMusic').classList.remove('playing');
    showToast('音频加载失败，请更换文件后重试');
  });
  return audio;
}

// ------------------------------------------------------------------ 配置读写

/** 纯享模式（内联 hash 与云端短链共用）：保留 hash，打上 pure 标记，取照片与界面语言 */
function applyPurePayload(payload) {
  pureMode = true;
  purePhotos = payload.photos;
  pureLang = PURE_LANGS[payload.config.lang] ? payload.config.lang : 'en';
  // 客户本次会话里手动切换过的语言优先（仅 sessionStorage，不清也不碰 localStorage）
  try {
    const savedLang = sessionStorage.getItem('aurora.lang');
    if (PURE_LANGS[savedLang]) pureLang = savedLang;
  } catch (err) { /* 隐私模式可能禁用 sessionStorage */ }
  document.documentElement.classList.add('pure');
  if (document.body) document.body.classList.add('pure');
}

/** 短链打不开（失效 / 被删除 / 断网）时，用浏览器语言给出本地化提示 */
function showShortLinkError() {
  const navLang = (navigator.languages && navigator.languages[0]) || navigator.language || 'en';
  const L = PURE_LANGS[guessPureLang(navLang)] || PURE_LANGS.en;
  try { document.documentElement.lang = L.htmlLang; } catch (err) { /* ignore */ }
  if (typeof window.__auroraFail === 'function') window.__auroraFail(L.errLink);
  const note = $('loaderNote');
  if (note) note.textContent = L.errLinkHint;
  const statusEl = $('loaderStatus');
  if (statusEl) {
    statusEl.dir = 'auto';
    statusEl.lang = L.htmlLang;
  }
  window.__AURORA_SHORT_ERROR__ = { id: shareIdFromHash(location.hash) };
}

async function loadConfig() {
  // 一键配置链接：#setup=<token>（给同事的电脑用）→ 把令牌存进这台浏览器并清理地址栏，
  // 之后按普通编辑页加载（不覆盖本机已保存的定制内容）
  const setupTok = setupTokenFromHash(location.hash);
  if (setupTok) {
    if (setShareToken(setupTok)) {
      setupLinkApplied = setupTok;
      setupLinkSession = true;
      try { sessionStorage.setItem(SETUP_SESSION_KEY, '1'); } catch (err) { /* ignore */ }
    }
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch (err) { /* file:// 下可能失败，忽略（未知 hash 会被 decodeSharePayload 忽略） */ }
  }

  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem('aurora.config') || 'null');
  } catch (err) { /* ignore */ }
  // 旧版默认收礼对象是 May（眉题 FOR MAY）；本机缓存里若仍是旧默认，自动迁移成新默认 Daylight
  if (saved && typeof saved === 'object' && saved.to === 'May'
    && (saved.line1 === undefined || saved.line1 === '愿你的每一个冬夜')
    && (saved.line2 === undefined || saved.line2 === '都有极光落在窗前')) {
    saved = { ...saved, to: DEFAULT_CONFIG.to };
    try { localStorage.setItem('aurora.config', JSON.stringify(saved)); } catch (err) { /* ignore */ }
  }
  let cfg = sanitizeConfig(saved || {}, DEFAULT_CONFIG);

  // 云端短链：#s=<id> → 从 GitHub 读取配置与照片（约 420px JPEG），纯享模式渲染
  const shortId = shareIdFromHash(location.hash);
  if (shortId) {
    shortLinkMode = true;
    const res = await fetchShareDoc(shortId);
    if (res.ok) {
      applyPurePayload(res.payload);
      return res.payload.config;
    }
    const err = new Error('short-link-failed');
    err.auroraLinkError = true;
    err.reason = res.reason;
    throw err;
  }

  const payload = decodeSharePayload(location.hash);
  if (payload) {
    cfg = payload.config;
    if (payload.mode === 'view') {
      // 内联纯享链接：保留 hash（刷新后仍是个性化页面），并尽早给页面打上纯享标记
      applyPurePayload(payload);
    } else {
      try {
        history.replaceState(null, '', location.pathname + location.search);
      } catch (err) { /* file:// 下可能失败，忽略 */ }
    }
  }
  return cfg;
}

function saveConfig() {
  if (pureMode) return; // 纯享模式不改写客户本机的偏好
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem('aurora.config', JSON.stringify(config));
    } catch (err) { /* 隐私模式可能禁用 localStorage */ }
  }, 150);
}

// ------------------------------------------------------------------ 排版与主题

function getBaseFontPx() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  let scale = w < 640 ? 0.64 : w < 1024 ? 0.85 : 1;
  // 手机横屏等矮视口：标题再收一档，给树留出空间
  if (h < 520) scale *= 0.7;
  return config.fontSize * scale;
}

function applyTypography() {
  const font = FONTS[config.font] || FONTS.serif;

  // 收礼对象 → 眉题（编辑页固定英文版式；纯享页跟随当前界面语言）
  $('eyebrowText').textContent = formatEyebrow();

  const lineEls = [$('line1'), $('line2')];
  const texts = [config.line1, config.line2];
  const basePx = getBaseFontPx();

  lineEls.forEach((el, i) => {
    el.textContent = texts[i] || '';
    el.style.fontFamily = font.stack;
    el.style.fontSize = basePx + 'px';
    el.style.color = config.color;
  });

  // 单行自适应：过长时整体缩小，保证不换行、不溢出
  const maxW = Math.max(180, $('blessLines').clientWidth);
  let natural = 0;
  lineEls.forEach((el) => {
    if (el.textContent) natural = Math.max(natural, el.scrollWidth);
  });
  const factor = natural > maxW ? maxW / natural : 1;
  const finalPx = Math.max(12, basePx * factor);
  lineEls.forEach((el) => { el.style.fontSize = finalPx + 'px'; });

  const greeting = $('greeting');
  greeting.style.setProperty('--text-glow', hexToRgba(config.color, 0.55));
  greeting.style.setProperty('--text-glow-soft', hexToRgba(config.color, 0.24));

  // 祝福文字变高 / 变矮时，重新给 3D 树留出安全区
  if (stage) {
    const { top, bottom } = computeInsets();
    stage.setSafeArea(top, bottom);
  }
}

function computeInsets() {
  const compact = window.innerWidth < 640;
  const g = $('greeting').getBoundingClientRect();
  const btn = $('btnScatter').getBoundingClientRect();
  const top = Math.max(0, g.bottom) + (compact ? 6 : 12);
  const bottom = Math.max(0, window.innerHeight - btn.top) + (compact ? 4 : 8);
  return { top, bottom };
}

function applyThemeToUI(theme) {
  const root = document.documentElement;
  root.style.setProperty('--accent', theme.ui.accent);
  root.style.setProperty('--accent-2', theme.ui.accent2);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme.bgTop);
}

function syncThemeChips() {
  const list = $('themeList');
  if (!list) return;
  list.querySelectorAll('.theme-chip').forEach((chip) => {
    chip.setAttribute('aria-checked', chip.dataset.theme === config.theme ? 'true' : 'false');
  });
}

function selectTheme(id) {
  if (pureMode) return;
  const theme = THEMES[id];
  if (!theme) return;
  if (stage && stage.theme === theme && config.theme === id) {
    syncThemeChips();
    return;
  }
  config.theme = id;
  applyThemeToUI(theme);
  syncThemeChips();
  if (stage) stage.setTheme(theme);
  saveConfig();
  showToast(`主题 · ${theme.name}`, 1600);
}

function setColor(value) {
  if (pureMode) return;
  const color = normalizeHex(value);
  if (!color) return;
  config.color = color;
  syncColorUI();
  applyTypography();
  saveConfig();
}

function syncColorUI() {
  $('inputColor').value = config.color;
  $('colorCode').textContent = config.color.toUpperCase();
  document.querySelectorAll('.swatch').forEach((s) => {
    s.classList.toggle('active', s.dataset.color.toLowerCase() === config.color.toLowerCase());
  });
}

function syncFontUI() {
  $('selectFont').value = config.font;
}

// ------------------------------------------------------------------ 聚散状态

function updateScatterUI() {
  const btn = $('btnScatter');
  const scattered = scatterState === 1;
  btn.setAttribute('aria-pressed', scattered ? 'true' : 'false');
  // 纯享页跟随所选语言（默认英语）；编辑页固定中文
  const dict = pureMode ? pureDict() : null;
  const scatterText = scattered
    ? (dict ? dict.gather : '让星光聚成树')
    : (dict ? dict.scatter : '让粒子散开');
  $('scatterLabel').textContent = scatterText;
  $('scatterIcon').textContent = scattered ? '✧' : '✦';
  if (dict) {
    btn.title = scatterText;
    btn.setAttribute('aria-label', scatterText);
  }
}

function setScatterState(value) {
  scatterState = value ? 1 : 0;
  if (stage) stage.setScatterTarget(scatterState);
  updateScatterUI();
}

function toggleScatter() {
  setScatterState(scatterState ? 0 : 1);
}

// ------------------------------------------------------------------ 面板与弹层

function openPanel(sectionId) {
  if (pureMode) return;
  const panel = $('panel');
  panel.classList.add('open');
  panel.setAttribute('aria-hidden', 'false');
  $('btnSettings').setAttribute('aria-expanded', 'true');
  if (window.innerWidth <= 640) {
    const scrim = $('panelScrim');
    scrim.hidden = false;
    requestAnimationFrame(() => scrim.classList.add('show'));
  }
  if (sectionId) {
    setTimeout(() => {
      const el = $(sectionId);
      if (!el) return;
      panel.scrollTo({ top: Math.max(0, el.offsetTop - 14), behavior: 'smooth' });
    }, 180);
  }
}

function closePanel() {
  const panel = $('panel');
  if (!panel.classList.contains('open')) return;
  panel.classList.remove('open');
  panel.setAttribute('aria-hidden', 'true');
  $('btnSettings').setAttribute('aria-expanded', 'false');
  const scrim = $('panelScrim');
  scrim.classList.remove('show');
  setTimeout(() => {
    if (!panel.classList.contains('open')) scrim.hidden = true;
  }, 320);
}

function togglePanel() {
  if ($('panel').classList.contains('open')) closePanel();
  else openPanel();
}

async function openShare() {
  if (pureMode) return;
  const editUrl = buildShareUrl();
  shareUrlValue = editUrl;
  $('shareUrl').value = editUrl;

  // 纯享链接：只保留场景、祝福文字与照片挂饰，客户打开后没有任何编辑入口
  const pure = await buildPureShareUrl();
  pureUrlValue = pure.url;
  pureIncludedCount = pure.included;
  $('pureUrl').value = pure.url;
  const pureMeta = [];
  const bgmTrack = BGM_TRACKS[config.bgm];
  pureMeta.push(bgmTrack ? `含内置旋律「${bgmTrack.name}」` : '不含背景音乐');
  if (config.lang && config.lang !== 'en' && PURE_LANGS[config.lang]) {
    pureMeta.push(`纯享页默认语言 ${PURE_LANGS[config.lang].name}`);
  }
  pureMeta.push(pure.included ? `含 ${pure.included} 张照片挂饰（已按 8,000 字符预算压缩进链接）` : '未含照片挂饰');
  pureMeta.push(`内联链接 ${pure.url.length.toLocaleString('en-US')} 字符`);
  if (pure.dropped) pureMeta.push(`有 ${pure.dropped} 张照片因链接过长未写入，建议减少照片后重新生成`);
  $('pureMeta').textContent = pureMeta.join(' · ');

  // 云端短链：每次打开弹层都从空白开始（配置可能已改，旧短链不代表当前内容）
  shortShare = null;
  $('shortUrl').value = '';
  $('shortRevoke').hidden = true;
  $('shortCopy').textContent = '复制链接';
  $('shortSetup').open = false;
  const relayOn = hasShareRelay();
  const minimalShare = relayOn || setupLinkSession; // 共享中转 / 同事配置链接：不显示令牌设置与配置链接生成
  if ($('shortSetup')) $('shortSetup').hidden = minimalShare; // 已接入共享中转或从配置链接进入：无需任何令牌设置
  // 一键配置链接（给同事的电脑）：每次打开弹层都重新生成，不保留上一条
  if ($('setupLink')) $('setupLink').value = '';
  if ($('setupLinkRow')) $('setupLinkRow').hidden = true;
  if ($('setupLinkMeta')) $('setupLinkMeta').hidden = true;
  if ($('setupLinkCopy')) $('setupLinkCopy').textContent = '复制配置链接';
  if ($('setupLinkMake')) $('setupLinkMake').hidden = minimalShare || !getShareToken();
  updateShortTokenState();
  if (relayOn || getShareToken()) {
    $('shortMeta').textContent = '';
  } else {
    $('shortMeta').textContent = '首次使用：先在下方「短链设置」里粘贴一次 GitHub 令牌（只保存在本机浏览器）。';
  }

  const theme = THEMES[config.theme];
  const font = FONTS[config.font];
  const chips = [`主题 · ${theme.name}`];
  if (config.line1.trim()) chips.push(`第一行 · ${config.line1.trim()}`);
  if (config.line2.trim()) chips.push(`第二行 · ${config.line2.trim()}`);
  chips.push(`收礼对象 · ${config.to.trim() || '未填写'}`);
  chips.push(`字体 · ${font.name}`);
  chips.push(`字号 · ${config.fontSize} px`);
  chips.push(`颜色 · ${config.color.toUpperCase()}`);
  chips.push(bgmTrack ? `背景音乐 · 内置「${bgmTrack.name}」` : '背景音乐 · 无');
  const langObj = PURE_LANGS[config.lang] || PURE_LANGS.en;
  chips.push(`纯享页语言 · ${langObj.name}${!config.lang || config.lang === 'en' ? '（默认）' : ''}`);

  const wrap = $('shareChips');
  wrap.innerHTML = '';
  chips.forEach((txt) => {
    const span = document.createElement('span');
    span.className = 'share-chip';
    span.textContent = txt;
    wrap.appendChild(span);
  });

  $('shareModal').hidden = false;
  $('shareCopy').textContent = '复制链接';
  $('pureCopy').textContent = '复制纯享链接';
  setTimeout(() => { try { $('shareUrl').focus(); $('shareUrl').select(); } catch (err) { /* ignore */ } }, 60);
}

function closeShare() {
  $('shareModal').hidden = true;
  // 令牌输入框不留明文（已保存的令牌仍在 localStorage，只在本机浏览器）
  try { $('shortToken').value = ''; } catch (err) { /* ignore */ }
  // 一键配置链接里含令牌，关掉弹层时一并清掉，不留在页面上
  try { $('setupLink').value = ''; } catch (err) { /* ignore */ }
}

/** 分享用站点根地址：去掉 index.html 与查询串（目录地址可直接打开），让链接再短 10 个字符 */
function shareBaseUrl() {
  try {
    const u = new URL(location.href);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return location.href.split('#')[0].split('?')[0];
    let path = u.pathname.replace(/\/index\.html?$/i, '/');
    if (!path.endsWith('/') && !/\.[a-z0-9]+$/i.test(path)) path += '/';
    return `${u.origin}${path}`;
  } catch (err) {
    return location.href.split('#')[0].split('?')[0];
  }
}

function buildShareUrl() {
  return `${shareBaseUrl()}#${encodeShareConfig(config)}`;
}

// 分享照片压缩档位：从清晰到省流逐级降低。
// 纯享链接总预算 8,000 字符：单张能留多大就留多大（1–3 张时最高 176px），
// 照片多时循环把「当前最占字符的那张」降一档，直到整条链接 ≤ 预算，6 张全部保留。
const SHARE_PHOTO_STEPS = [
  { size: 176, q: 0.62 }, { size: 168, q: 0.60 }, { size: 160, q: 0.58 }, { size: 152, q: 0.56 },
  { size: 144, q: 0.56 }, { size: 136, q: 0.54 }, { size: 128, q: 0.52 }, { size: 120, q: 0.50 },
  { size: 112, q: 0.48 }, { size: 104, q: 0.46 }, { size: 96, q: 0.44 }, { size: 88, q: 0.42 },
  { size: 80, q: 0.40 }, { size: 72, q: 0.38 }, { size: 64, q: 0.36 }, { size: 56, q: 0.34 },
  { size: 48, q: 0.32 }, { size: 40, q: 0.30 }, { size: 32, q: 0.28 },
];

function loadShareImage(dataUrl) {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = dataUrl;
    } catch (err) { resolve(null); }
  });
}

/** 把照片居中裁成 S×S 正方形并编码为 JPEG dataURL（链接内嵌与云端短链共用） */
function drawSquareJpeg(img, S, q) {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0b1a2c';
  ctx.fillRect(0, 0, S, S);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const s = Math.max(S / img.naturalWidth, S / img.naturalHeight);
  const dw = img.naturalWidth * s;
  const dh = img.naturalHeight * s;
  ctx.drawImage(img, (S - dw) / 2, (S - dh) / 2, dw, dh);
  return c.toDataURL('image/jpeg', q);
}

/** 把照片按指定档位压成正方形 JPEG 并转成可进 hash 的 token */
function encodeSharePhoto(img, step) {
  const idx = Math.min(step, SHARE_PHOTO_STEPS.length - 1);
  const { size: S, q } = SHARE_PHOTO_STEPS[idx];
  try {
    const token = compactPhotoToToken(drawSquareJpeg(img, S, q));
    return token ? { token, step: idx } : null;
  } catch (err) {
    return null;
  }
}

// 云端短链照片档位：从 420px 高清起，整份文档超过 CLOUD_DOC_MAX 才逐档降最占体积的那张
const CLOUD_PHOTO_STEPS = [
  { size: 420, q: 0.82 }, { size: 420, q: 0.74 }, { size: 400, q: 0.68 }, { size: 380, q: 0.62 },
  { size: 360, q: 0.56 }, { size: 340, q: 0.50 }, { size: 320, q: 0.45 }, { size: 300, q: 0.40 },
  { size: 280, q: 0.36 }, { size: 256, q: 0.32 },
];
const CLOUD_DOC_MAX = 520000; // 云端 JSON 字符上限（GitHub Contents API 单文件约 1 MB，留足余量）

/** 云端短链的照片编码：输出 data:image/jpeg;base64,… 便于直接挂到树上与预览 */
function encodeCloudPhoto(img, step) {
  const idx = Math.min(step, CLOUD_PHOTO_STEPS.length - 1);
  const { size: S, q } = CLOUD_PHOTO_STEPS[idx];
  try {
    const url = drawSquareJpeg(img, S, q);
    return /^data:image\/jpeg;base64,/.test(url) ? { url, step: idx } : null;
  } catch (err) {
    return null;
  }
}

/** 生成纯享链接：mode=view；照片按整条 ≤ PURE_URL_MAX 字符的预算自适应压缩，6 张全部尽量写入 */
async function buildPureShareUrl() {
  const baseUrl = `${shareBaseUrl()}#${encodeShareConfig(config, { mode: 'view', photos: [] })}`;
  const urls = photos.slice(0, MAX_PHOTOS);
  if (!urls.length) return { url: baseUrl, included: 0, dropped: 0 };

  const items = [];
  for (const url of urls) {
    const img = await loadShareImage(url);
    if (!img) continue;
    const enc = encodeSharePhoto(img, 0);
    if (enc) items.push({ img, ...enc });
  }
  if (!items.length) return { url: baseUrl, included: 0, dropped: 0 };

  // 预算 = 上限 − 不含照片的链接 − '&ph=' − token 之间的分隔点
  const budget = PURE_URL_MAX - baseUrl.length - 4 - (items.length - 1);
  let total = items.reduce((n, it) => n + it.token.length, 0);
  while (total > budget) {
    let pick = -1;
    for (let i = 0; i < items.length; i++) {
      if (items[i].step >= SHARE_PHOTO_STEPS.length - 1) continue;
      if (pick < 0 || items[i].token.length > items[pick].token.length) pick = i;
    }
    if (pick < 0) break;
    const next = encodeSharePhoto(items[pick].img, items[pick].step + 1);
    if (!next) break;
    total += next.token.length - items[pick].token.length;
    items[pick].token = next.token;
    items[pick].step = next.step;
  }

  // 兜底：只有降到底仍超预算（或照片无法解码）时，才从最后一张起舍弃
  let keep = items.length;
  while (keep > 0) {
    const len = baseUrl.length + 4 + items.slice(0, keep).reduce((n, it) => n + it.token.length, 0) + (keep - 1);
    if (len <= PURE_URL_MAX) break;
    keep--;
  }
  const tokens = items.slice(0, keep).map((it) => it.token);
  const url = keep ? `${baseUrl}&ph=${tokens.join('.')}` : baseUrl;
  return { url, included: keep, dropped: urls.length - keep };
}

// ------------------------------------------------------------------ 纯享短链（云端数据，约 60 字符）

/** 组装云端短链文档：配置 + 照片（420px 起，按整体体积自动降档，6 张全部保留） */
async function buildCloudDoc() {
  const urls = photos.slice(0, MAX_PHOTOS);
  const items = [];
  for (const url of urls) {
    const img = await loadShareImage(url);
    if (!img) continue;
    const enc = encodeCloudPhoto(img, 0);
    if (enc) items.push({ img, url: enc.url, step: enc.step });
  }
  // 文字字段与 JSON 结构预留 4,000 字符
  const budget = CLOUD_DOC_MAX - 4000;
  let total = items.reduce((n, it) => n + it.url.length, 0);
  while (total > budget) {
    let pick = -1;
    for (let i = 0; i < items.length; i++) {
      if (items[i].step >= CLOUD_PHOTO_STEPS.length - 1) continue;
      if (pick < 0 || items[i].url.length > items[pick].url.length) pick = i;
    }
    if (pick < 0) break;
    const next = encodeCloudPhoto(items[pick].img, items[pick].step + 1);
    if (!next) break;
    total += next.url.length - items[pick].url.length;
    items[pick].url = next.url;
    items[pick].step = next.step;
  }
  const doc = buildShareDoc(config, items.map((it) => it.url));
  const sizes = items.map((it) => CLOUD_PHOTO_STEPS[it.step].size);
  const minS = sizes.length ? Math.min(...sizes) : 0;
  const maxS = sizes.length ? Math.max(...sizes) : 0;
  return {
    doc,
    json: JSON.stringify(doc),
    included: items.length,
    photoNote: minS === maxS ? `${maxS}px` : `${minS}–${maxS}px`,
  };
}

function uploadErrorText(res) {
  if (!res) return '上传失败，请稍后重试';
  if (res.error === 'network') return '无法连接 GitHub，请检查网络后重试';
  if (res.status === 401) return '令牌无效或已过期（GitHub 401），请重新填写令牌';
  if (res.status === 403) return '令牌没有写入权限，或 GitHub 暂时限流（403），请稍后重试';
  if (res.status === 404) return `找不到仓库 ${SHARE_OWNER}/${SHARE_REPO}（404），请确认仓库仍存在且令牌可访问`;
  if (res.status === 409 || res.status === 422) return `云端写入被拒绝（${res.status}），可能是文档过大或短链 id 冲突，请重试`;
  return `上传失败（HTTP ${res.status || '?'}）`;
}

// 共享中转（relay/）返回的错误码 → 中文提示
function relayErrorText(res) {
  if (!res) return '短链服务暂时不可用，请稍后重试';
  if (res.error === 'network') return '无法连接短链服务，请检查网络后重试';
  if (res.error === 'timeout') return '短链服务响应超时，请稍后重试';
  if (res.error === 'too-large') return '照片太大，超出了短链服务的上限';
  if (res.error === 'bad-doc') return '当前内容无法生成短链（数据格式异常），请调整后重试';
  if (res.error === 'bad-origin') return '短链服务拒绝了当前网站的请求（域名不在允许列表）';
  if (res.error === 'unauthorized' || res.error === 'no-token' || res.error === 'no-repo') return '短链服务无法写入云端（仓库或令牌配置有问题），请联系管理员';
  if (res.error === 'rate-limited') return '操作太频繁，请稍等片刻再试';
  if (res.error === 'not-found') return '这条短链已经不存在（可能已被删除）';
  if (res.error === 'bad-key') return '删除校验失败：只能在刚生成短链的这一次分享里删除';
  return `短链服务返回错误（HTTP ${res.status || '?'}${res.error && res.error !== 'http' ? ' / ' + res.error : ''}）`;
}

function tokenErrText(r) {
  if (!r) return '校验失败，请重试';
  if (r.reason === 'format') return '令牌格式不对：应以 github_pat_ 或 ghp_ 开头（不要带空格或引号）';
  if (r.reason === 'bad-token') return '令牌无效或已过期（GitHub 401），请重新生成';
  if (r.reason === 'no-repo') return `令牌无权访问 ${SHARE_OWNER}/${SHARE_REPO}（404）：请确认令牌的 Repository access 包含该仓库`;
  if (r.reason === 'no-push') return '令牌能读取但没有写入权限：请把该仓库的 Contents 设为 Read and write';
  if (r.reason === 'network') return '无法连接 GitHub，请检查网络后重试';
  return `GitHub 返回 HTTP ${r.status || '?'}`;
}

function updateShortTokenState() {
  const token = getShareToken();
  const st = $('shortTokenState');
  const clr = $('shortTokenClear');
  if (clr) clr.hidden = !token;
  // 只有「本机令牌直连且非配置链接会话」才需要一键配置链接（接入共享中转或同事端无需再生成）
  const mk = $('setupLinkMake');
  if (mk) mk.hidden = hasShareRelay() || setupLinkSession || !token;
  if (!token) {
    if ($('setupLink')) $('setupLink').value = '';
    if ($('setupLinkRow')) $('setupLinkRow').hidden = true;
    if ($('setupLinkMeta')) $('setupLinkMeta').hidden = true;
  }
  if (!st) return;
  // 不驻留「已配置令牌 / 未配置令牌」状态行，只在保存校验时给出临时反馈（错误、校验中、已连接）
  st.textContent = '';
}

async function saveShortToken() {
  const input = $('shortToken');
  const raw = (input.value || '').trim();
  const st = $('shortTokenState');
  const btn = $('shortTokenSave');
  if (!raw) { st.textContent = '请先粘贴 GitHub 令牌'; try { input.focus(); } catch (err) { /* ignore */ } return; }
  if (!looksLikeGithubToken(raw)) { st.textContent = tokenErrText({ reason: 'format' }); return; }
  if (btn.disabled) return;
  const oldText = btn.textContent;
  btn.disabled = true;
  btn.textContent = '校验中…';
  st.textContent = '正在向 GitHub 校验令牌…';
  try {
    const r = await checkShareToken(raw);
    if (!r.ok) { st.textContent = tokenErrText(r); return; }
    if (!setShareToken(raw)) { st.textContent = '浏览器不允许写入 localStorage（隐私模式？），令牌无法保存'; return; }
    input.value = '';
    updateShortTokenState();
    st.textContent = `已连接 ${r.fullName} ✓`;
    showToast('短链令牌已保存');
  } finally {
    btn.disabled = false;
    btn.textContent = oldText;
  }
}

function forgetShortToken() {
  clearShareToken();
  updateShortTokenState();
  showToast('已清除本机保存的令牌');
}

// 一键配置链接：把本机保存的令牌写进链接的 hash（#setup=<token>），同事在自己电脑的浏览器打开一次，
// 页面会自动把令牌保存到他的 localStorage 并清理地址栏，之后他直接点「生成短链」即可。不经过任何服务器。
function makeSetupLink() {
  const token = getShareToken();
  const meta = $('setupLinkMeta');
  if (hasShareRelay() || setupLinkSession) return; // 已接共享中转，或当前就是配置链接会话，无需再生成
  if (!token) {
    showToast('先在下方「短链设置」里保存令牌，再生成配置链接');
    $('shortSetup').open = true;
    try { $('shortToken').focus(); } catch (err) { /* ignore */ }
    return;
  }
  const url = `${shareBaseUrl()}#setup=${token}`;
  $('setupLink').value = url;
  $('setupLinkRow').hidden = false;
  meta.hidden = true;
  meta.textContent = `一键配置链接 ${url.length} 字符：在同事电脑的浏览器打开一次，令牌会自动保存并清理地址栏，之后他直接点「生成链接」即可（换浏览器或清站点数据后需重新打开）。这条链接含令牌，只私下发给同事，不要发到群里或外部；令牌泄露或过期时，去 GitHub 撤销后在下方清除令牌并重新生成。`;
  showToast('已生成配置链接 · 点「复制配置链接」');
  try { $('setupLink').focus(); $('setupLink').select(); } catch (err) { /* ignore */ }
}

async function copySetupLink() {
  if (!$('setupLink').value) {
    showToast('请先点「生成一键配置链接」');
    return;
  }
  const ok = await copyToClipboard('setupLink');
  if (ok) {
    showToast('配置链接已复制 · 只私下发给同事');
    flashButton('setupLinkCopy', '已复制 ✓', '复制配置链接');
  } else {
    showToast('自动复制失败，请全选输入框内容后按 Ctrl / Cmd + C 手动复制');
  }
}

async function createShortShare() {
  const meta = $('shortMeta');
  const relayOn = hasShareRelay();
  const token = getShareToken();
  if (!relayOn && !token) {
    meta.textContent = '还没有配置 GitHub 令牌：请先在下方「短链设置」里粘贴一次（只保存在本机浏览器）。';
    $('shortSetup').open = true;
    try { $('shortToken').focus(); } catch (err) { /* ignore */ }
    return;
  }
  const btn = $('shortCreate');
  if (btn.disabled) return;
  const oldText = btn.textContent;
  btn.disabled = true;
  btn.textContent = '生成中…';
  meta.textContent = relayOn ? '正在压缩照片并保存到云端（经共享短链服务）…' : '正在压缩照片并写入云端…';
  try {
    const built = await buildCloudDoc();
    if (relayOn) {
      // 共享中转：消息由中转写入同一云端仓库，浏览器无需任何令牌
      const rres = await uploadShareViaRelay(built.doc);
      if (!rres.ok) {
        meta.textContent = relayErrorText(rres);
        showToast('短链生成失败');
        return;
      }
      const rurl = `${shareBaseUrl()}#s=${rres.id}`;
      shortShare = { id: rres.id, sha: '', dk: rres.dk, url: rurl, included: built.included, via: 'relay' };
      $('shortUrl').value = rurl;
      $('shortRevoke').hidden = true; // 「删除这条云端短链」入口不再显示
      meta.textContent = ''; // 生成成功后不再显示短链描述行（只保留输入框与按钮）
      showToast('链接已生成 · 点「复制链接」发给客户');
      return;
    }
    const id = makeShareId();
    const res = await uploadShareDoc(token, id, built.doc);
    if (!res.ok) {
      meta.textContent = uploadErrorText(res);
      showToast('短链生成失败');
      return;
    }
    const url = `${shareBaseUrl()}#s=${id}`;
    shortShare = { id, sha: res.sha || '', url, included: built.included };
    $('shortUrl').value = url;
    $('shortRevoke').hidden = true; // 「删除这条云端短链」入口不再显示
    meta.textContent = ''; // 生成成功后不再显示短链描述行（只保留输入框与按钮）
    showToast('链接已生成 · 点「复制链接」发给客户');
  } catch (err) {
    meta.textContent = `生成失败：${(err && err.message) || '未知错误'}`;
  } finally {
    btn.disabled = false;
    btn.textContent = oldText;
  }
}

async function copyShortUrl() {
  const input = $('shortUrl');
  if (!input.value) {
    showToast('请先点「生成链接」');
    return;
  }
  const ok = await copyToClipboard('shortUrl');
  if (ok) {
    showToast('链接已复制 · 客户打开时联网读取照片');
    flashButton('shortCopy', '已复制 ✓', '复制链接');
  } else {
    showToast('自动复制失败，请全选输入框内容后按 Ctrl / Cmd + C 手动复制');
  }
}

async function revokeShortShare() {
  if (!shortShare) return;
  const meta = $('shortMeta');
  const btn = $('shortRevoke');
  const done = () => {
    $('shortUrl').value = '';
    $('shortRevoke').hidden = true;
    shortShare = null;
    meta.textContent = '';
    showToast('已删除云端短链');
  };
  if (shortShare.dk && hasShareRelay()) {
    // 共享中转：凭生成时拿到的删除密钥删除，无需令牌
    if (btn.disabled) return;
    btn.disabled = true;
    meta.textContent = '正在删除云端短链…';
    try {
      const rres = await deleteShareViaRelay(shortShare.id, shortShare.dk);
      if (rres.ok) done();
      else { meta.textContent = relayErrorText(rres); showToast('删除失败'); }
    } finally {
      btn.disabled = false;
    }
    return;
  }
  const token = getShareToken();
  if (!token) {
    meta.textContent = '需要先配置令牌才能删除云端短链。';
    $('shortSetup').open = true;
    return;
  }
  if (btn.disabled) return;
  btn.disabled = true;
  meta.textContent = '正在删除云端短链…';
  try {
    const res = await deleteShareDoc(token, shortShare.id, shortShare.sha);
    if (res.ok) done();
    else { meta.textContent = uploadErrorText(res); showToast('删除失败'); }
  } finally {
    btn.disabled = false;
  }
}

async function copyToClipboard(inputId) {
  const input = $(inputId);
  const url = input.value;
  let ok = false;
  try {
    await navigator.clipboard.writeText(url);
    ok = true;
  } catch (err) {
    try {
      input.focus();
      input.select();
      input.setSelectionRange(0, url.length);
      ok = document.execCommand('copy');
    } catch (err2) {
      ok = false;
    }
  }
  if (!ok) {
    try { input.focus(); input.select(); } catch (err) { /* ignore */ }
  }
  return ok;
}

function flashButton(id, doneText, normalText) {
  const btn = $(id);
  if (!btn) return;
  btn.textContent = doneText;
  setTimeout(() => { btn.textContent = normalText; }, 2000);
}

async function copyShareUrl() {
  const ok = await copyToClipboard('shareUrl');
  if (ok) {
    showToast('编辑版链接已复制 · 照片与音乐不会同步');
    flashButton('shareCopy', '已复制 ✓', '复制链接');
  } else {
    showToast('自动复制失败，请按 Ctrl / Cmd + C 手动复制');
  }
}

async function copyPureUrl() {
  const ok = await copyToClipboard('pureUrl');
  if (ok) {
    showToast(`纯享链接已复制${pureIncludedCount ? ` · 含 ${pureIncludedCount} 张照片` : ''}`);
    flashButton('pureCopy', '已复制 ✓', '复制纯享链接');
  } else {
    showToast('自动复制失败，请全选输入框内容后按 Ctrl / Cmd + C 手动复制');
  }
}

// ------------------------------------------------------------------ PNG 导出

function drawGreetingOnCanvas(ctx, W, H, scale) {
  // 眉题
  const eb = $('eyebrowText');
  if (eb.textContent.trim()) {
    const cs = getComputedStyle(eb);
    const r = eb.getBoundingClientRect();
    const fs = parseFloat(cs.fontSize) * scale;
    ctx.save();
    ctx.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${(parseFloat(cs.letterSpacing) || 0) * scale}px`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = cs.color;
    ctx.shadowColor = cs.color;
    ctx.shadowBlur = fs * 1.1;
    const cx = (r.left + r.width / 2) * scale;
    const cy = (r.top + r.height / 2) * scale;
    ctx.fillText(eb.textContent, cx, cy);
    ctx.shadowBlur = 0;
    ctx.fillText(eb.textContent, cx, cy);
    ctx.restore();
  }

  // 两行祝福（逐行读取 DOM 实际计算后的字体、字号、位置）
  [$('line1'), $('line2')].forEach((el) => {
    const text = el.textContent;
    if (!text) return;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const fs = parseFloat(cs.fontSize) * scale;
    ctx.save();
    ctx.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${(parseFloat(cs.letterSpacing) || 0) * scale}px`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = cs.color;
    const x = (r.left + r.width / 2) * scale;
    const y = (r.top + r.height / 2) * scale;

    // 底部柔和暗影，保证亮色背景上也清晰
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 12 * scale;
    ctx.shadowOffsetY = 2 * scale;
    ctx.fillText(text, x, y);

    // 主题辉光
    ctx.shadowOffsetY = 0;
    ctx.shadowColor = hexToRgba(config.color, 0.58);
    ctx.shadowBlur = 24 * scale;
    ctx.fillText(text, x, y);
    ctx.shadowBlur = 52 * scale;
    ctx.shadowColor = hexToRgba(config.color, 0.3);
    ctx.fillText(text, x, y);

    // 清晰字面
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'rgba(0,0,0,0)';
    ctx.fillText(text, x, y);
    ctx.restore();
  });
}

async function savePNG() {
  if (pureMode) return;
  if (!stage) {
    showToast('场景尚未就绪，请稍后再试');
    return;
  }
  try {
    const glCanvas = stage.captureCanvas();
    const W = glCanvas.width;
    const H = glCanvas.height;
    const scale = W / window.innerWidth;

    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');
    if (!ctx) throw new Error('无法创建导出画布');
    ctx.drawImage(glCanvas, 0, 0, W, H);

    // 与页面一致的暗角，让画面更聚焦
    const radial = ctx.createRadialGradient(W / 2, H * 0.47, Math.min(W, H) * 0.3, W / 2, H * 0.47, Math.max(W, H) * 0.72);
    radial.addColorStop(0, 'rgba(1,6,14,0)');
    radial.addColorStop(1, 'rgba(1,6,14,0.5)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, W, H);
    const lin = ctx.createLinearGradient(0, 0, 0, H);
    lin.addColorStop(0, 'rgba(2,8,18,0.5)');
    lin.addColorStop(0.2, 'rgba(2,8,18,0)');
    lin.addColorStop(0.8, 'rgba(2,8,18,0)');
    lin.addColorStop(1, 'rgba(2,8,18,0.5)');
    ctx.fillStyle = lin;
    ctx.fillRect(0, 0, W, H);

    const uiHidden = document.body.classList.contains('ui-hidden');
    if (!uiHidden) {
      drawGreetingOnCanvas(ctx, W, H, scale);

      // 右下角品牌水印
      ctx.save();
      ctx.globalAlpha = 0.58;
      ctx.fillStyle = '#e6f4ff';
      ctx.font = `600 ${Math.max(9, 10.5 * scale)}px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${1.4 * scale}px`;
      ctx.fillText('DAYLIGHT FURNITURE · 极光圣诞树', W - 20 * scale, H - 14 * scale);
      ctx.restore();
    }

    const blob = await new Promise((resolve) => out.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('PNG 编码失败');

    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
    const filename = `daylight-furniture-${stamp}.png`;

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    showToast(`已保存 PNG · ${filename}（${Math.round(blob.size / 1024)} KB）`);
  } catch (err) {
    console.error(err);
    showToast(`保存 PNG 失败：${err.message || '未知错误'}`);
  }
}

// ------------------------------------------------------------------ 本机存储（IndexedDB）

const DB_NAME = 'aurora-noel-local';
const DB_STORE = 'kv';
let dbPromise = null;

function openDB() {
  if (!('indexedDB' in window)) return Promise.reject(new Error('IndexedDB unavailable'));
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      let req;
      try {
        req = indexedDB.open(DB_NAME, 1);
      } catch (err) {
        reject(err);
        return;
      }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
      req.onblocked = () => reject(new Error('IndexedDB blocked'));
    });
  }
  return dbPromise;
}

async function idbGet(key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readonly');
    const rq = tx.objectStore(DB_STORE).get(key);
    rq.onsuccess = () => resolve(rq.result);
    rq.onerror = () => reject(rq.error);
  });
}

async function idbSet(key, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB write aborted'));
  });
}

async function idbDel(key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// ------------------------------------------------------------------ 照片挂饰

function renderPhotoThumbs() {
  const wrap = $('photoThumbs');
  wrap.innerHTML = '';
  photos.forEach((url, idx) => {
    const item = document.createElement('div');
    item.className = 'thumb';
    const img = document.createElement('img');
    img.src = url;
    img.alt = `照片挂饰 ${idx + 1}`;
    img.draggable = false;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'thumb-remove';
    remove.setAttribute('aria-label', `移除照片挂饰 ${idx + 1}`);
    remove.textContent = '×';
    remove.addEventListener('click', () => removePhoto(idx));
    item.append(img, remove);
    wrap.appendChild(item);
  });
  $('photoCount').textContent = `${photos.length} / ${MAX_PHOTOS}`;
}

function processPhotoFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('不是图片文件'));
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      reject(new Error('图片超过 25MB'));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const S = 420;
        const c = document.createElement('canvas');
        c.width = c.height = S;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#0b1a2c';
        ctx.fillRect(0, 0, S, S);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const s = Math.max(S / img.naturalWidth, S / img.naturalHeight);
        const dw = img.naturalWidth * s;
        const dh = img.naturalHeight * s;
        ctx.drawImage(img, (S - dw) / 2, (S - dh) / 2, dw, dh);
        resolve(c.toDataURL('image/jpeg', 0.9));
      } catch (err) {
        reject(new Error('图片处理失败'));
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('格式不支持或文件已损坏'));
    };
    img.src = url;
  });
}

async function persistPhotos() {
  try {
    await idbSet('photos', photos);
    return true;
  } catch (err) {
    showToast('本机存储不可用或空间不足，照片仅在本次会话有效');
    return false;
  }
}

async function onPhotoFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  if (photos.length >= MAX_PHOTOS) {
    showToast(`最多添加 ${MAX_PHOTOS} 张照片挂饰，可先移除旧照片`);
    return;
  }
  const room = MAX_PHOTOS - photos.length;
  const batch = files.slice(0, room);
  if (files.length > room) showToast(`最多 ${MAX_PHOTOS} 张照片挂饰，已处理前 ${room} 张`);

  let added = 0;
  for (const file of batch) {
    try {
      const dataUrl = await processPhotoFile(file);
      photos.push(dataUrl);
      added++;
    } catch (err) {
      showToast(`无法读取「${file.name}」：${err.message || '格式不支持'}`);
    }
  }
  if (added > 0) {
    renderPhotoThumbs();
    if (stage) {
      try { await stage.setPhotos(photos); } catch (err) { console.error(err); }
    }
    await persistPhotos();
    showToast(added > 1 ? `已添加 ${added} 张照片挂饰，散开后重新聚合即可看到` : '已添加照片挂饰 · 挂在树上了');
  }
}

async function removePhoto(index) {
  if (index < 0 || index >= photos.length) return;
  photos.splice(index, 1);
  renderPhotoThumbs();
  if (stage) {
    try { await stage.setPhotos(photos.slice()); } catch (err) { console.error(err); }
  }
  await persistPhotos();
  showToast('已移除照片挂饰');
}

// ------------------------------------------------------------------ 背景音乐（内置旋律 + 本机文件）

function getChime() {
  if (!chime) {
    chime = new ChimePlayer({
      volume,
      onStateChange: () => { syncBgmUI(); updateMusicButton(); updatePureMusicBtn(); },
      onError: (err) => console.warn('[chime]', err),
    });
  }
  return chime;
}

function bgmIsPlaying() {
  return !!(chime && chime.playing && activePlay === 'bgm');
}

function updateMusicButton() {
  const btn = $('btnMusic');
  if (!btn) return;
  const filePlaying = !!(music && audio && !audio.paused);
  btn.classList.toggle('playing', filePlaying || bgmIsPlaying());
}

function buildBgmChips() {
  const wrap = $('bgmChips');
  if (!wrap) return;
  wrap.innerHTML = '';
  const items = [{ id: '', name: '无音乐', desc: '不带声音' }]
    .concat(BGM_ORDER.map((id) => BGM_TRACKS[id]).filter(Boolean));
  items.forEach((t) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'bgm-chip';
    b.dataset.bgm = t.id;
    b.setAttribute('aria-pressed', 'false');
    const strong = document.createElement('strong');
    strong.textContent = t.name;
    b.appendChild(strong);
    const small = document.createElement('small');
    small.textContent = t.desc || t.en || '';
    b.appendChild(small);
    b.addEventListener('click', () => selectBgm(t.id));
    wrap.appendChild(b);
  });
  syncBgmUI();
}

function syncBgmUI() {
  const wrap = $('bgmChips');
  if (wrap) {
    wrap.querySelectorAll('.bgm-chip').forEach((b) => {
      const on = b.dataset.bgm === (config.bgm || '');
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  const track = BGM_TRACKS[config.bgm];
  const row = $('bgmRow');
  if (row) row.hidden = !track;
  const nameEl = $('bgmName');
  if (!nameEl || !row || !track) return;
  const playing = bgmIsPlaying();
  nameEl.textContent = `${track.name} · ${track.en}`;
  const stEl = $('bgmState');
  if (stEl) stEl.textContent = playing ? '正在播放 · 再点暂停' : '点击试听 · 会随纯享链接带走';
  const pb = $('btnBgmPlay');
  if (pb) {
    pb.textContent = playing ? '❚❚' : '▶';
    pb.setAttribute('aria-label', playing ? '暂停内置旋律' : '试听内置旋律');
  }
}

async function playBgmPreview() {
  if (!config.bgm || pureMode) return;
  const c = getChime();
  activePlay = 'bgm';
  if (audio && !audio.paused) audio.pause();
  try {
    await c.play(config.bgm);
  } catch (err) {
    console.warn('[bgm]', err);
    showToast('无法播放内置旋律：当前浏览器不支持 Web Audio');
  }
  syncBgmUI();
  updateMusicButton();
}

async function toggleBgmPreview() {
  if (pureMode) return;
  if (!config.bgm) {
    showToast('先在「纯享链接内置旋律」里选一首');
    return;
  }
  if (bgmIsPlaying()) {
    if (chime) chime.pause();
    syncBgmUI();
    updateMusicButton();
    return;
  }
  await playBgmPreview();
}

function selectBgm(id) {
  if (pureMode) return;
  if (id && !BGM_TRACKS[id]) id = '';
  if (config.bgm === id) {
    if (id) toggleBgmPreview(); // 再点已选中的曲目：试听 / 暂停
    return;
  }
  config.bgm = id;
  saveConfig();
  if (!id) {
    if (chime && chime.playing) chime.pause();
    syncBgmUI();
    updateMusicButton();
    return;
  }
  syncBgmUI();
  playBgmPreview();
}

// 纯享模式：右下角音符按钮 + 首次触碰自动响起
let pureMusicAutoBound = false;

function updatePureMusicBtn() {
  if (!pureMode) return;
  const btn = $('pureMusic');
  if (!btn) return;
  const track = BGM_TRACKS[config.bgm];
  btn.hidden = !track;
  if (!track) return;
  const dict = pureDict();
  const on = bgmIsPlaying();
  const text = on ? dict.musicOff : dict.musicOn;
  btn.classList.toggle('playing', on);
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.setAttribute('aria-label', text);
  btn.title = text;
  const label = $('pureMusicLabel');
  if (label) label.textContent = text;
}

// ------------------------------------------------------------------ 纯享页界面语言（默认英语）与编辑面板默认语言

function pureDict() {
  return PURE_LANGS[pureLang] || PURE_LANGS.en;
}

function formatEyebrow() {
  const dict = pureMode ? pureDict() : PURE_LANGS.en;
  return dict.eyebrow((config.to || '').trim());
}

function closePureLangMenu() {
  const wrap = $('pureLangWrap');
  const menu = $('pureLangMenu');
  const btn = $('pureLang');
  if (wrap) wrap.classList.remove('open');
  if (menu) menu.hidden = true;
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

function syncPureLangUI() {
  if (!pureMode) return;
  const dict = pureDict();
  const btn = $('pureLang');
  if (btn) {
    btn.setAttribute('aria-label', dict.lang);
    btn.title = dict.lang;
  }
  const label = $('pureLangLabel');
  if (label) label.textContent = dict.short;
  const menu = $('pureLangMenu');
  if (menu) {
    menu.setAttribute('aria-label', dict.lang);
    menu.querySelectorAll('.pure-lang-item').forEach((item) => {
      const on = item.dataset.lang === pureLang;
      item.setAttribute('aria-current', on ? 'true' : 'false');
    });
  }
}

function applyPureLang() {
  if (!pureMode) return;
  document.documentElement.lang = pureDict().htmlLang;
  syncPureLangUI();
  updateScatterUI();
  updatePureMusicBtn();
  syncGestureButtons();
  syncPhotoLightboxUI();
  syncGestureHelpUI();
  applyTypography();
}

function setPureLang(id) {
  if (!pureMode || !PURE_LANGS[id]) return;
  pureLang = id;
  try { sessionStorage.setItem('aurora.lang', id); } catch (err) { /* ignore */ }
  closePureLangMenu();
  applyPureLang();
}

function togglePureLangMenu(ev) {
  if (ev) ev.stopPropagation();
  const wrap = $('pureLangWrap');
  const menu = $('pureLangMenu');
  const btn = $('pureLang');
  if (!wrap || !menu || !btn) return;
  if (menu.hidden) {
    wrap.classList.add('open');
    menu.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
  } else {
    closePureLangMenu();
  }
}

function setupPureLang() {
  if (!pureMode) return;
  const wrap = $('pureLangWrap');
  const btn = $('pureLang');
  const menu = $('pureLangMenu');
  if (!wrap || !btn || !menu) return;
  wrap.hidden = false;
  menu.innerHTML = '';
  PURE_LANG_ORDER.forEach((id) => {
    const dict = PURE_LANGS[id];
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'pure-lang-item';
    item.dataset.lang = id;
    item.setAttribute('lang', dict.htmlLang);
    const name = document.createElement('span');
    name.textContent = dict.name;
    name.dir = 'auto';
    const code = document.createElement('small');
    code.textContent = dict.short;
    item.appendChild(name);
    item.appendChild(code);
    item.addEventListener('click', (ev) => { ev.stopPropagation(); setPureLang(id); });
    menu.appendChild(item);
  });
  btn.addEventListener('click', togglePureLangMenu);
  document.addEventListener('pointerdown', (ev) => {
    if (!wrap.classList.contains('open')) return;
    if (wrap.contains(ev.target)) return;
    closePureLangMenu();
  });
  applyPureLang();
}

function buildLangChips() {
  const wrap = $('langChips');
  if (!wrap) return;
  wrap.innerHTML = '';
  PURE_LANG_ORDER.forEach((id) => {
    const dict = PURE_LANGS[id];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'bgm-chip';
    b.dataset.lang = id;
    b.setAttribute('aria-pressed', 'false');
    const strong = document.createElement('strong');
    strong.textContent = dict.name;
    b.appendChild(strong);
    const small = document.createElement('small');
    small.textContent = id === 'en' ? '默认' : dict.short;
    b.appendChild(small);
    b.addEventListener('click', () => selectLang(id));
    wrap.appendChild(b);
  });
  syncLangUI();
}

function syncLangUI() {
  const wrap = $('langChips');
  if (!wrap) return;
  wrap.querySelectorAll('.bgm-chip').forEach((b) => {
    const on = b.dataset.lang === (config.lang || 'en');
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

function selectLang(id) {
  if (pureMode || !PURE_LANGS[id]) return;
  if ((config.lang || 'en') === id) return;
  config.lang = id;
  syncLangUI();
  saveConfig();
  showToast(`纯享页默认语言 · ${PURE_LANGS[id].name}${id === 'en' ? '（默认）' : ''}`, 1700);
}

function removePureMusicAuto() {
  if (!pureMusicAutoBound) return;
  pureMusicAutoBound = false;
  window.removeEventListener('pointerdown', onPureFirstTouch, true);
  window.removeEventListener('keydown', onPureFirstTouch, true);
}

function startPureMusic() {
  if (!pureMode || !config.bgm) return;
  removePureMusicAuto();
  const c = getChime();
  activePlay = 'bgm';
  c.play(config.bgm).then(() => updatePureMusicBtn()).catch((err) => console.warn('[bgm]', err));
  updatePureMusicBtn();
}

function onPureFirstTouch(ev) {
  // 点在音符按钮上时交给按钮的 click 处理，避免“刚开就关”
  if (ev && ev.target && ev.target.closest && ev.target.closest('#pureMusic')) return;
  if (!config.bgm) { removePureMusicAuto(); return; }
  startPureMusic();
}

function togglePureMusic() {
  if (!pureMode || !config.bgm) return;
  removePureMusicAuto();
  const c = getChime();
  if (bgmIsPlaying()) {
    c.pause();
  } else {
    activePlay = 'bgm';
    c.play(config.bgm).catch((err) => console.warn('[bgm]', err));
  }
  updatePureMusicBtn();
}

function setupPureMusic() {
  if (!pureMode) return;
  const btn = $('pureMusic');
  if (!btn) return;
  if (!BGM_TRACKS[config.bgm]) { btn.hidden = true; return; }
  btn.hidden = false;
  btn.addEventListener('click', (e) => { e.stopPropagation(); togglePureMusic(); });
  if (!pureMusicAutoBound) {
    pureMusicAutoBound = true;
    window.addEventListener('pointerdown', onPureFirstTouch, true);
    window.addEventListener('keydown', onPureFirstTouch, true);
  }
  updatePureMusicBtn();
}

function setMusic(blob, name, { persist = true } = {}) {
  if (chime && chime.playing) chime.pause();
  const a = getAudio();
  a.pause();
  if (music && music.url) URL.revokeObjectURL(music.url);
  const url = URL.createObjectURL(blob);
  music = { name: name || '背景音乐', blob, url };
  a.src = url;
  a.volume = volume;
  try { a.load(); } catch (err) { /* ignore */ }

  $('musicRow').hidden = false;
  $('btnMusicRemove').hidden = false;
  $('musicName').textContent = music.name;
  $('musicState').textContent = '已就绪 · 点击播放';
  $('btnMusicPlay').textContent = '▶';
  updateMusicButton();

  if (persist) {
    idbSet('music', { name: music.name, blob }).catch(() => {
      showToast('本机存储不可用，音乐仅在本次会话有效');
    });
  }
}

async function onMusicFile(file) {
  if (!file) return;
  const isAudio = file.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac|opus)$/i.test(file.name);
  if (!isAudio) {
    showToast('请选择音频文件（mp3 / wav / ogg / m4a 等）');
    return;
  }
  if (file.size > 30 * 1024 * 1024) {
    showToast('音频文件超过 30MB，请压缩后再上传');
    return;
  }
  setMusic(file, file.name, { persist: true });
  showToast('已添加背景音乐 · 仅本机播放，纯享链接使用内置旋律');
}

async function toggleMusic() {
  if (pureMode) return;
  if (music && audio && !audio.paused) {
    audio.pause();
    updateMusicButton();
    return;
  }
  if (bgmIsPlaying()) {
    if (chime) chime.pause();
    updateMusicButton();
    return;
  }
  // 之前播的是内置旋律 → 继续播它；否则优先本机上传的文件
  if (activePlay === 'bgm' && config.bgm) {
    await playBgmPreview();
    return;
  }
  if (music) {
    const a = getAudio();
    try {
      await a.play();
    } catch (err) {
      showToast(err && err.name === 'NotAllowedError'
        ? '浏览器阻止了播放，请再点一次播放按钮'
        : '音频无法播放，请尝试其他音频文件');
    }
    updateMusicButton();
    return;
  }
  if (config.bgm) {
    await playBgmPreview();
    return;
  }
  openPanel('sec-music');
  showToast('还没有背景音乐，请先选一首内置旋律或上传音频文件');
}

async function removeMusic() {
  const a = getAudio();
  a.pause();
  a.removeAttribute('src');
  try { a.load(); } catch (err) { /* ignore */ }
  if (music && music.url) URL.revokeObjectURL(music.url);
  music = null;
  if (activePlay === 'file') activePlay = null;
  $('musicRow').hidden = true;
  $('btnMusicRemove').hidden = true;
  updateMusicButton();
  syncBgmUI();
  try { await idbDel('music'); } catch (err) { /* ignore */ }
  showToast(config.bgm ? '已移除上传的音乐 · 纯享链接仍使用内置旋律' : '已移除背景音乐');
}

async function restoreLocalMedia() {
  // 照片（本机 IndexedDB；失败则静默跳过）
  try {
    const saved = await idbGet('photos');
    if (Array.isArray(saved) && saved.length) {
      photos = saved.filter((u) => typeof u === 'string' && u.startsWith('data:image/')).slice(0, MAX_PHOTOS);
      if (photos.length) {
        renderPhotoThumbs();
        if (stage) await stage.setPhotos(photos);
      }
    }
  } catch (err) { /* IndexedDB 不可用 */ }

  // 音乐
  try {
    const saved = await idbGet('music');
    if (saved && saved.blob) {
      setMusic(saved.blob, saved.name || '背景音乐', { persist: false });
    }
  } catch (err) { /* IndexedDB 不可用 */ }
}

// ------------------------------------------------------------------ 摄像头手势

function setGestureBadge(text, state) {
  const starting = state === 'starting';
  const badge = $('gestureBadge');
  const cls = 'gesture-badge' + (state === 'open' ? ' state-open' : state === 'fist' ? ' state-fist' : '');
  if (badge) {
    // 启动阶段不显示 "Starting camera…"（模型就绪后直接给出识别提示）
    badge.hidden = starting;
    badge.textContent = starting ? '' : text;
    badge.className = cls;
  }
  // 纯享页用左下角状态条显示识别状态（不显示摄像头画面，也不挡圣诞树）
  const pill = $('pureGesturePill');
  if (pill) {
    pill.className = 'pure-gesture-pill' + (state === 'open' ? ' state-open' : state === 'fist' ? ' state-fist' : '');
    // 启动阶段与无文本时隐藏；其余状态（未检测到手 / 识别中 / 张开 / 握拳）显示在左下角
    pill.hidden = starting || !text;
    const pt = $('pureGesturePillText');
    if (pt) pt.textContent = text || '';
  }
}

function setGesturePillVisible(visible) {
  const pill = $('pureGesturePill');
  if (pill) pill.hidden = !visible;
}

function gestureMsg(key, fallback) {
  if (pureMode) {
    const d = pureDict();
    if (d && typeof d[key] === 'string') return d[key];
  }
  return fallback;
}

function syncGestureButtons() {
  const on = gestureOn;
  const label = on ? '✋ 关闭手势控制' : '✋ 开启手势控制';
  if ($('btnGesture2')) $('btnGesture2').textContent = label;
  if ($('btnGesture')) $('btnGesture').hidden = on || pureMode;

  // 纯享页专用手势按钮（编辑按钮不出现），文案跟随当前界面语言
  const pb = $('pureGesture');
  if (pb) {
    pb.hidden = !pureMode;
    if (pureMode) {
      const txt = on ? pureDict().gestureOff : pureDict().gestureOn;
      const lbl = $('pureGestureLabel');
      if (lbl) lbl.textContent = txt;
      pb.setAttribute('aria-pressed', on ? 'true' : 'false');
      pb.setAttribute('aria-label', txt);
      pb.title = txt;
      pb.classList.toggle('on', on);
    }
  }

  const tip = $('gestureTip');
  if (tip) tip.textContent = pureMode ? pureDict().gestureTip : '✋ 掌心向前张开手掌散开 · ✊ 握拳聚合';
  const stopBtn = $('btnGestureStop');
  if (stopBtn) {
    if (pureMode) {
      stopBtn.textContent = '×';
      stopBtn.setAttribute('aria-label', pureDict().gestureOff);
      stopBtn.title = pureDict().gestureOff;
    } else {
      stopBtn.textContent = '关闭';
      stopBtn.setAttribute('aria-label', '关闭手势控制');
      stopBtn.removeAttribute('title');
    }
  }
}

function gestureErrorText(err) {
  const name = err && err.name;
  const stageName = err && err.stage;
  if (pureMode) {
    const d = pureDict();
    if (stageName === 'camera') return d.gErrCam;
    if (stageName === 'model') return d.gErrModel;
    if (stageName === 'runtime') return d.gErrRuntime;
    return d.gFail;
  }
  if (stageName === 'camera') {
    if (name === 'NotAllowedError' || name === 'SecurityError') return '摄像头权限被拒绝或不可用 · 已保留鼠标、键盘、触控控制';
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') return '未检测到摄像头 · 请使用鼠标、键盘或触控控制';
    if (name === 'NotReadableError' || name === 'TrackStartError') return '摄像头被其他程序占用 · 请关闭占用后重试，或使用鼠标 / 键盘 / 触控';
    if (name === 'NotSupportedError') return '当前浏览器或访问方式不支持摄像头（需 https 或 localhost）· 请使用其他控制方式';
  }
  if (stageName === 'model') return '手势识别模型加载失败 · 已保留鼠标、键盘、触控控制';
  if (stageName === 'runtime') return '手势识别中断 · 已切换回鼠标、键盘与触控';
  return '手势启动失败 · 请使用鼠标、键盘或触控控制';
}

function onGestureState(state) {
  if (!gestureOn) return;
  gestureLastState = state;
  const card = $('gestureCard');
  if (card.hidden) card.hidden = false;

  if (state === 'open') {
    const msg = gestureMsg('gOpen', '✋ 张开手掌 · 散开');
    setGestureBadge(msg, 'open');
    gestureRecognized = true;
    if (scatterState !== 1) {
      setScatterState(1);
      showToast((pureMode ? '' : '已识别 · ') + msg, 1500);
    }
  } else if (state === 'fist') {
    const msg = gestureMsg('gFist', '✊ 握拳 · 聚合');
    setGestureBadge(msg, 'fist');
    gestureRecognized = true;
    if (scatterState !== 0) {
      setScatterState(0);
      showToast((pureMode ? '' : '已识别 · ') + msg, 1500);
    }
  } else if (state === 'unclear') {
    setGestureBadge(gestureMsg('gUnclear', '识别中 · 请将掌心朝向镜头，张开手掌或握拳'), 'idle');
  } else if (state === 'nohand') {
    setGestureBadge(gestureMsg('gNoHand', '未检测到手 · 把手放进画面'), 'idle');
  } else if (state === 'starting') {
    setGestureBadge('', 'starting');
  }
}

function ensureGesture() {
  if (gesture) return gesture;
  gesture = new GestureController({
    video: $('gestureVideo'),
    onState: onGestureState,
    onReady: () => {
      if (!gestureOn) return;
      setGestureBadge(gestureMsg('gNoHand', '把一只手掌放进画面'), 'idle');
      showToast(pureMode ? pureDict().gReady : '手势识别已开启 · 掌心向前张开手掌散开，握拳聚合', 3600);
      // 相机已开但一直没识别到手势时，提醒一次（不常驻，不挡画面）
      setTimeout(() => {
        if (!gestureOn || gestureRecognized) return;
        showToast(gestureMsg('gNoHand', '未检测到手 · 把手放到前置镜头前，光线亮一些'), 3400);
      }, 6500);
    },
    onError: (err) => {
      console.warn('[gesture]', err);
      gestureOn = false;
      $('gestureCard').hidden = true;
      setGesturePillVisible(false);
      syncGestureButtons();
      showToast(gestureErrorText(err), 3600);
    },
  });
  return gesture;
}

function startGesture() {
  if (gestureOn) return;
  gestureOn = true;
  gestureLastState = '';
  gestureRecognized = false;
  $('gestureCard').hidden = false;
  setGesturePillVisible(false);
  syncGestureButtons();
  setGestureBadge('', 'starting');
  ensureGesture().start();
}

function stopGesture(silent = false) {
  if (gesture) gesture.stop();
  const wasOn = gestureOn;
  gestureOn = false;
  $('gestureCard').hidden = true;
  setGesturePillVisible(false);
  syncGestureButtons();
  if (wasOn && !silent) {
    showToast(pureMode ? pureDict().gClosed : '手势控制已关闭 · 可继续用鼠标 / 键盘 / 触控');
  }
}

function toggleGesture() {
  if (gestureOn) stopGesture();
  else startGesture();
}

// ------------------------------------------------------------------ 纯享页照片预览

function syncPhotoLightboxUI() {
  const lb = $('photoLightbox');
  if (!lb) return;
  // 纯享页跟随 15 种界面语言；编辑版用中文提示
  const d = pureMode ? pureDict() : { photoAlt: '照片预览', photoHint: '点击空白处或按 Esc 关闭', photoClose: '关闭照片预览' };
  const img = $('photoLightboxImg');
  if (img) img.alt = d.photoAlt;
  const hint = $('photoLightboxHint');
  if (hint) hint.textContent = d.photoHint;
  const close = $('photoLightboxClose');
  if (close) close.setAttribute('aria-label', d.photoClose);
  lb.setAttribute('aria-label', d.photoAlt);
}

function openPhotoPreview(index) {
  const url = photos[index];
  if (!url) return;
  const lb = $('photoLightbox');
  const img = $('photoLightboxImg');
  if (!lb || !img) return;
  photoPreviewIndex = index;
  img.src = url;
  syncPhotoLightboxUI();
  lb.hidden = false;
}

function closePhotoPreview() {
  const lb = $('photoLightbox');
  if (!lb || lb.hidden) return;
  lb.hidden = true;
  photoPreviewIndex = -1;
  const img = $('photoLightboxImg');
  if (img) img.removeAttribute('src');
}

function setupPurePhotoPreview() {
  // 编辑版与纯享版都支持：轻点树上的照片挂饰即可放大预览（拖拽旋转 / 双指缩放不触发）
  const sceneEl = $('scene');
  let down = null;
  let hoverRaf = 0;
  let hx = 0;
  let hy = 0;

  sceneEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
  });
  sceneEl.addEventListener('pointerup', (e) => {
    if (!down || down.id !== e.pointerId) return;
    const dx = e.clientX - down.x;
    const dy = e.clientY - down.y;
    const dt = performance.now() - down.t;
    down = null;
    // 只把“轻点”当作预览，拖拽旋转 / 双指缩放不触发
    if (Math.hypot(dx, dy) > 10 || dt > 500) return;
    if ($('photoLightbox') && !$('photoLightbox').hidden) return;
    const idx = stage ? stage.pickPhoto(e.clientX, e.clientY) : -1;
    if (idx >= 0) openPhotoPreview(idx);
  });
  sceneEl.addEventListener('pointercancel', () => { down = null; });
  sceneEl.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons) return;
    hx = e.clientX;
    hy = e.clientY;
    if (hoverRaf) return;
    hoverRaf = requestAnimationFrame(() => {
      hoverRaf = 0;
      const idx = stage ? stage.pickPhoto(hx, hy) : -1;
      sceneEl.classList.toggle('photo-hover', idx >= 0);
    });
  });
  sceneEl.addEventListener('pointerleave', () => {
    if (hoverRaf) { cancelAnimationFrame(hoverRaf); hoverRaf = 0; }
    sceneEl.classList.remove('photo-hover');
  });

  const lb = $('photoLightbox');
  if (lb) {
    lb.addEventListener('click', (e) => {
      e.stopPropagation();
      closePhotoPreview();
    });
  }
  // 预览 / 手势指引打开时空格不再触发聚散，避免误触
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && ((lb && !lb.hidden) || (gestureGuide && gestureGuide.isOpen()))) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
}

// ------------------------------------------------------------------ 纯享页手势玩法指引（右上角「?」）

function syncGestureHelpUI() {
  if (!pureMode) return;
  const d = pureDict();
  const help = $('pureGestureHelp');
  if (help) {
    help.hidden = false;
    help.setAttribute('aria-label', d.gHelp);
    help.title = d.gHelp;
    const lbl = $('pureGestureHelpLabel');
    if (lbl) lbl.textContent = d.gHelp;
  }
  if (gestureGuide) gestureGuide.setDict(d);
}

function setupPureGestureGuide() {
  if (!pureMode) return;
  const root = $('gestureGuide');
  const canvas = $('gestureGuideCanvas');
  if (!root || !canvas) return;
  gestureGuide = new GestureGuide({
    root,
    canvas,
    titleEl: $('gestureGuideTitle'),
    openEl: $('gestureGuideOpen'),
    fistEl: $('gestureGuideFist'),
    closeBtn: $('gestureGuideClose'),
  });
  gestureGuide.setDict(pureDict());
  const help = $('pureGestureHelp');
  if (help) {
    help.hidden = false;
    help.addEventListener('click', () => gestureGuide.open());
  }
  const closeBtn = $('gestureGuideClose');
  if (closeBtn) closeBtn.addEventListener('click', () => gestureGuide.close());
  root.addEventListener('click', (e) => {
    if (e.target === root) { gestureGuide.close(); return; }
    const step = e.target && e.target.closest ? e.target.closest('.gg-step') : null;
    if (step) gestureGuide.jumpTo(step.dataset.step);
  });
}

// ------------------------------------------------------------------ 界面初始化

function buildThemeList() {
  const wrap = $('themeList');
  THEME_ORDER.forEach((id) => {
    const t = THEMES[id];
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'theme-chip';
    chip.dataset.theme = id;
    chip.setAttribute('role', 'radio');
    chip.setAttribute('aria-checked', 'false');
    chip.title = `${t.name} · ${t.en}`;
    const orb = document.createElement('span');
    orb.className = 'theme-orb';
    orb.style.background = `linear-gradient(140deg, ${t.orb[0]} 0%, ${t.orb[1]} 55%, ${t.orb[2]} 100%)`;
    const name = document.createElement('span');
    name.className = 'theme-name';
    name.textContent = t.name;
    chip.append(orb, name);
    chip.addEventListener('click', () => selectTheme(id));
    wrap.appendChild(chip);
  });
}

function buildFontOptions() {
  const sel = $('selectFont');
  FONT_ORDER.forEach((id) => {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = `${FONTS[id].name} · ${FONTS[id].en}`;
    opt.style.fontFamily = FONTS[id].stack;
    sel.appendChild(opt);
  });
}

function buildColorPresets() {
  const wrap = $('colorPresets');
  COLOR_PRESETS.forEach((p) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch';
    b.dataset.color = p.value;
    b.style.background = p.value;
    b.title = p.name;
    b.setAttribute('aria-label', `文字颜色：${p.name}`);
    b.addEventListener('click', () => setColor(p.value));
    wrap.appendChild(b);
  });
}

function syncInputsFromConfig() {
  $('inputTo').value = config.to;
  $('inputLine1').value = config.line1;
  $('inputLine2').value = config.line2;
  $('selectFont').value = config.font;
  $('inputColor').value = config.color;
  $('colorCode').textContent = config.color.toUpperCase();
  $('rangeSize').value = String(config.fontSize);
  $('sizeOut').textContent = String(config.fontSize);
  syncColorUI();
  syncFontUI();
}

function bindEvents() {
  // 顶栏
  $('btnMusic').addEventListener('click', toggleMusic);
  $('btnSettings').addEventListener('click', togglePanel);
  $('btnShare').addEventListener('click', openShare);
  $('btnSave').addEventListener('click', savePNG);

  // 面板
  $('btnPanelClose').addEventListener('click', closePanel);
  $('panelScrim').addEventListener('click', closePanel);

  // 祝福文字
  const onText = (key, el) => {
    config[key] = el.value.replace(/[\r\n]/g, ' ').slice(0, MAX_LEN[key === 'to' ? 'to' : 'line']);
    applyTypography();
    saveConfig();
  };
  $('inputTo').addEventListener('input', (e) => onText('to', e.target));
  $('inputLine1').addEventListener('input', (e) => onText('line1', e.target));
  $('inputLine2').addEventListener('input', (e) => onText('line2', e.target));

  // 字体 / 字号 / 颜色
  $('selectFont').addEventListener('change', (e) => {
    if (!FONTS[e.target.value]) return;
    config.font = e.target.value;
    applyTypography();
    saveConfig();
  });
  $('rangeSize').addEventListener('input', (e) => {
    config.fontSize = clamp(Math.round(Number(e.target.value) || 50), 28, 96);
    $('sizeOut').textContent = String(config.fontSize);
    applyTypography();
    saveConfig();
  });
  $('inputColor').addEventListener('input', (e) => setColor(e.target.value));

  // 散开 / 聚合
  $('btnScatter').addEventListener('click', toggleScatter);

  // 照片
  $('inputPhoto').addEventListener('change', async (e) => {
    // FileList 是实时的：先拷贝成数组，再清空 input，否则文件会丢失
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    await onPhotoFiles(files);
  });

  // 音乐
  $('inputMusic').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    await onMusicFile(file);
  });
  $('btnMusicPlay').addEventListener('click', toggleMusic);
  $('btnMusicRemove').addEventListener('click', removeMusic);
  $('btnBgmPlay').addEventListener('click', toggleBgmPreview);
  $('rangeVolume').addEventListener('input', (e) => {
    volume = clamp(Number(e.target.value) / 100, 0, 1);
    if (audio) audio.volume = volume;
    if (chime) chime.setVolume(volume);
    try { localStorage.setItem('aurora.volume', String(volume)); } catch (err) { /* ignore */ }
  });

  // 手势（纯享页使用 #pureGesture，编辑页使用 #btnGesture / #btnGesture2）
  $('btnGesture').addEventListener('click', toggleGesture);
  $('btnGestureStop').addEventListener('click', () => stopGesture());
  $('btnGesture2').addEventListener('click', toggleGesture);
  if ($('pureGesture')) $('pureGesture').addEventListener('click', toggleGesture);

  // 分享弹层
  $('shareClose').addEventListener('click', closeShare);
  $('shareCopy').addEventListener('click', copyShareUrl);
  $('pureCopy').addEventListener('click', copyPureUrl);
  $('shareModal').addEventListener('pointerdown', (e) => {
    if (e.target === $('shareModal')) closeShare();
  });
  $('shareUrl').addEventListener('focus', (e) => {
    try { e.target.select(); } catch (err) { /* ignore */ }
  });
  // 纯享短链：生成 / 复制 / 删除云端数据 / 令牌保存与清除
  $('shortCreate').addEventListener('click', createShortShare);
  $('shortCopy').addEventListener('click', copyShortUrl);
  $('shortRevoke').addEventListener('click', revokeShortShare);
  $('shortTokenSave').addEventListener('click', saveShortToken);
  $('shortTokenClear').addEventListener('click', forgetShortToken);
  // 给同事的一键配置链接
  $('setupLinkMake').addEventListener('click', makeSetupLink);
  $('setupLinkCopy').addEventListener('click', copySetupLink);
  $('setupLink').addEventListener('focus', (e) => {
    try { e.target.select(); } catch (err) { /* ignore */ }
  });
  $('shortUrl').addEventListener('focus', (e) => {
    try { e.target.select(); } catch (err) { /* ignore */ }
  });
  $('shortToken').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveShortToken();
    }
  });

  // 点击面板外关闭（移动端与桌面一致）
  document.addEventListener('pointerdown', (e) => {
    const panel = $('panel');
    if (!panel.classList.contains('open')) return;
    const t = e.target;
    if (panel.contains(t) || $('btnSettings').contains(t)) return;
    if (t.closest && t.closest('#shareModal')) return;
    closePanel();
  });

  // 键盘
  window.addEventListener('keydown', (e) => {
    const t = e.target;
    const tag = (t && t.tagName) || '';
    const editing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable);
    if (editing) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // 焦点在按钮上时，保留空格 / 回车的原生按钮激活行为
    if (tag === 'BUTTON' && (e.code === 'Space' || e.key === 'Enter')) return;

    // 纯享模式：只保留「空格 聚散」「R 重置视角」，其余快捷键一律无效
    if (pureMode) {
      if (e.key === 'Escape') {
        if (gestureGuide && gestureGuide.isOpen()) { gestureGuide.close(); return; }
        const lb = $('photoLightbox');
        if (lb && !lb.hidden) { closePhotoPreview(); return; }
        if (gestureOn) { stopGesture(); return; }
        closePureLangMenu();
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        if (gestureGuide && gestureGuide.isOpen()) return;
        toggleScatter();
        return;
      }
      if (!e.repeat && (e.key === 'r' || e.key === 'R')) {
        if (stage) stage.resetView();
        return;
      }
      return;
    }

    const modalOpen = !$('shareModal').hidden;
    if (e.key === 'Escape') {
      const lbEdit = $('photoLightbox');
      if (lbEdit && !lbEdit.hidden) { closePhotoPreview(); return; }
      if (modalOpen) { closeShare(); return; }
      if ($('panel').classList.contains('open')) { closePanel(); return; }
      if (gestureOn) { stopGesture(); return; }
      return;
    }
    if (modalOpen) return;

    if (e.code === 'Space') {
      e.preventDefault();
      toggleScatter();
      return;
    }
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === 'r') {
      if (stage) stage.resetView();
      showToast('视角已重置', 1500);
    } else if (k === 'g') {
      toggleGesture();
    } else if (k === 's') {
      e.preventDefault();
      savePNG();
    } else if (k === 'h') {
      const hidden = document.body.classList.toggle('ui-hidden');
      showToast(hidden ? '界面已隐藏 · 按 H 恢复' : '界面已显示', 1600);
    } else if (/^[1-5]$/.test(k)) {
      selectTheme(THEME_ORDER[Number(k) - 1]);
    }
  });

  // 窗口尺寸变化
  let resizeRaf = 0;
  const onResize = () => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(layout);
  };
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 260));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
}

function layout() {
  if (!stage) return;
  applyTypography();
  const { top, bottom } = computeInsets();
  stage.resize(window.innerWidth, window.innerHeight);
  stage.setSafeArea(top, bottom);
}

// ------------------------------------------------------------------ 启动

function detectMobile() {
  return window.matchMedia('(pointer: coarse)').matches
    || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
    || window.innerWidth <= 640;
}

// 品牌 logo 加载失败时退回 ✦ 单色标记，不影响页面其它功能
function bindBrandLogoFallback() {
  document.querySelectorAll('.brand-mark img, .loader-mark img, .pure-brand img').forEach((img) => {
    const fallback = () => {
      const wrap = img.parentElement;
      if (wrap) wrap.classList.add('logo-fallback');
      img.remove();
    };
    if (img.complete && img.naturalWidth === 0) fallback();
    else img.addEventListener('error', fallback, { once: true });
  });
}

async function boot() {
  const status = (text, pct) => {
    if (typeof window.__auroraStatus === 'function') window.__auroraStatus(text, pct);
  };

  try {
    status('Reading your customization…', 16);
    try {
      config = await loadConfig();
    } catch (err) {
      if (err && err.auroraLinkError) {
        showShortLinkError();
        return;
      }
      throw err;
    }
    isMobile = detectMobile();

    // 音量
    try {
      // 注意：Number(null) === 0，未存过音量时必须保持默认 0.6，否则一进来就是静音
      const rawVol = localStorage.getItem('aurora.volume');
      if (rawVol !== null && rawVol.trim() !== '') {
        const v = Number(rawVol);
        if (Number.isFinite(v) && v >= 0 && v <= 1) volume = v;
      }
    } catch (err) { /* ignore */ }
    $('rangeVolume').value = String(Math.round(volume * 100));

    bindBrandLogoFallback();
    buildThemeList();
    buildFontOptions();
    buildColorPresets();
    buildBgmChips();
    buildLangChips();
    bindEvents();
    if (setupLinkApplied) {
      showToast('已保存');
      updateShortTokenState();
    }
    syncInputsFromConfig();
    syncThemeChips();
    applyThemeToUI(THEMES[config.theme]);
    applyTypography();
    updateScatterUI();
    setupPureMusic();
    setupPureLang();
    setupPureGestureGuide();
    syncGestureButtons();
    setupPurePhotoPreview();

    status('Compiling the aurora shaders…', 42);
    stage = new AuroraStage($('scene'), {
      theme: THEMES[config.theme],
      isMobile,
      onContextLost: () => showToast('图形上下文丢失，请刷新页面恢复', 5000),
    });

    // 纯享链接里携带的照片挂饰（已压缩），直接挂到树上；不读写本机 IndexedDB
    if (pureMode && purePhotos.length) {
      photos = purePhotos.slice(0, MAX_PHOTOS);
      renderPhotoThumbs();
      stage.setPhotos(photos.slice()).catch((err) => console.warn('[photos]', err));
    }

    status('Lighting up the Christmas tree…', 78);
    // 等 LOGO 点云就绪（本地图片，通常几十毫秒；最多等 500ms），保证开场散开态直接是 Daylight LOGO
    if (stage.logoPromise) {
      await Promise.race([stage.logoPromise, new Promise((resolve) => { setTimeout(resolve, 500); })]);
    }
    // 初始：以散开的 LOGO 粒子展示，保持不动，等用户点击后再聚合成树（不自动变形）
    stage.snapScatter(1);
    scatterState = 1;
    updateScatterUI();

    layout();
    stage.start();
  } catch (err) {
    console.error(err);
    const msg = /WebGL/i.test(String(err && err.message))
      ? '无法启动 3D 渲染：请使用支持 WebGL2 的 Chrome / Edge / Safari，并确认已开启硬件加速'
      : `场景初始化失败：${(err && err.message) || '未知错误'}`;
    if (typeof window.__auroraFail === 'function') window.__auroraFail(msg);
    return;
  }

  // 自动化验收与问题排查用的轻量调试接口（getState 只读；setScatter / savePNG / buildShareUrl 触发现有交互逻辑）
  window.__AURORA__ = {
    getState: () => ({
      ready: !!(window.__AURORA_BOOT__ && window.__AURORA_BOOT__.ready),
      mode: pureMode ? 'view' : 'edit',
      pure: pureMode,
      theme: config.theme,
      font: config.font,
      fontSize: config.fontSize,
      color: config.color,
      line1: config.line1,
      line2: config.line2,
      to: config.to,
      scatter: stage ? stage.scatter : null,
      scatterTarget: stage ? stage.scatterTarget : null,
      particles: stage ? stage.count : 0,
      logoReady: !!(stage && stage.logoReady),
      logoScale: stage ? stage.treeUniforms.uLogoScale.value : 0,
      logoAspect: stage ? stage.logoAspect : 0,
      cameraDist: stage ? Math.hypot(stage.camera.position.x, stage.camera.position.y - stage.fitTargetY, stage.camera.position.z) : 0,
      snow: stage ? stage.snow.geometry.attributes.position.count : 0,
      photos: photos.length,
      music: music ? music.name : null,
      musicPaused: audio ? audio.paused : true,
      bgm: config.bgm || null,
      bgmPlaying: !!(chime && chime.playing),
      lang: pureMode ? pureLang : (config.lang || 'en'),
      gestureOn,
      photoPreview: !!($('photoLightbox') && !$('photoLightbox').hidden),
      dpr: stage ? stage.dpr : 0,
      qualityDrops: stage ? stage._dprDrops : 0,
      size: [window.innerWidth, window.innerHeight],
      view: stage ? {
        theta: +stage.orbit.thetaTarget.toFixed(4),
        elev: +stage.orbit.elevTarget.toFixed(4),
        zoom: +stage.orbit.zoomTarget.toFixed(4),
      } : null,
    }),
    setScatter: (v) => setScatterState(v),
    photoInfo: () => (stage ? stage.getPhotoInfo() : []),
    photoPoints: () => (stage ? stage.getPhotoScreenPoints() : []),
    savePNG,
    buildShareUrl,
    buildPureShareUrl,
    shortShare: () => (shortShare ? { ...shortShare } : null),
    shortLinkMode: () => shortLinkMode,
    createShortShare,
    makeSetupLink,
    setupLink: () => ($('setupLink') ? $('setupLink').value : ''),
    setupLinkApplied: () => setupLinkApplied,
    gestureGuideOpen: () => !!(gestureGuide && gestureGuide.isOpen()),
  };

  // 首次渲染两帧后收起加载层
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      status('Aurora is ready', 100);
      const loader = $('loader');
      if (loader) loader.classList.add('done');
      if (window.__AURORA_BOOT__) window.__AURORA_BOOT__.ready = true;
      // 进入页面后保持初始的 LOGO 散开界面，不自动聚合成树；由用户点击「让星光聚成树」再变形
    });
  });

  // 异步恢复本机照片与音乐（不阻塞首屏）；纯享模式只用链接里携带的照片，不读取本机媒体
  if (!pureMode) restoreLocalMedia().catch((err) => console.warn('[restore]', err));

  // 字体加载完成后重新排版一次（系统字体通常瞬时完成，作为兜底）
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (stage) {
        applyTypography();
        saveConfig();
      }
    }).catch(() => {});
  }

  document.addEventListener('visibilitychange', () => {
    // 页面隐藏时暂停手势循环以节省电量（不影响已设置的聚散状态）
    if (document.hidden && gesture && gesture.active) {
      gesture.stop();
      gestureOn = false;
      $('gestureCard').hidden = true;
      setGesturePillVisible(false);
      syncGestureButtons();
    }
    // 纯享模式切到后台时暂停内置旋律，回来后再点右下角音符即可继续
    if (document.hidden && pureMode && chime && chime.playing) {
      chime.pause();
      updatePureMusicBtn();
    }
  });
}

boot();
