// 纯享短链 · 云端数据存取
// 短链格式：<站点地址>/#s=<id>（约 60 字符）。配置与压缩后的照片（约 420px JPEG）存到
// GitHub 公开仓库 daylightchristmas/aurora-shares 的 s/<id>.json；客户打开短链时从
// raw.githubusercontent.com（→ jsDelivr → GitHub API）读取一次。
// 写入有两种方式：
//   1) 共享中转（推荐）：部署 relay/（见 relay/README.md）后把地址填到 SHARE_RELAY_STATIC，
//      令牌只存在中转服务里，业务 / 同事的浏览器无需任何配置；
//   2) 本机直连（未接入中转时的回退）：编辑端在分享弹层粘贴一次只对该仓库有 Contents 读写权限的
//      GitHub 令牌，令牌只保存在本机浏览器 localStorage，不进代码、不进链接。

import {
  THEMES, FONTS, PURE_LANGS, BGM_TRACKS, DEFAULT_CONFIG, MAX_PHOTOS, sanitizeConfig,
} from './config.js';

export const SHARE_OWNER = 'daylightchristmas';
export const SHARE_REPO = 'aurora-shares';
export const SHARE_BRANCH = 'main';
export const SHARE_DIR = 's';
export const SHARE_ID_RE = /^[A-Za-z0-9]{8,24}$/;
export const SHARE_TOKEN_KEY = 'aurora.share.token';

// 共享中转地址（推荐方式）：把写入 GitHub 的令牌放在中转服务里（部署见 relay/README.md），
// 业务 / 同事的浏览器就完全不用配置任何令牌，点「生成短链」即可。
// 部署好后把地址填在下面（如 https://aurora-share.xxx.workers.dev 或你自己网站的 relay.php）；
// 留空则退回「在本机粘贴 GitHub 令牌直连 GitHub」的旧方式。
export const SHARE_RELAY_STATIC = '';

/** 当前生效的共享中转地址（空串 = 未接入，需要本机令牌） */
export function shareRelayUrl() {
  let raw = SHARE_RELAY_STATIC;
  try {
    if (typeof window !== 'undefined' && window.AURORA_SHARE_RELAY) raw = window.AURORA_SHARE_RELAY;
  } catch (err) { /* ignore */ }
  const v = String(raw || '').trim().replace(/\/+$/, '');
  return /^https?:\/\/[^\s/?#]{3,}/i.test(v) ? v : '';
}

export function hasShareRelay() {
  return !!shareRelayUrl();
}

async function postRelay(payload, timeoutMs) {
  const url = shareRelayUrl();
  if (!url) return { ok: false, error: 'no-relay' };
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs || 30000) : null;
  try {
    // text/plain 属于 CORS 简单请求，免预检；中转服务只读请求体，不看 Content-Type
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(payload),
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: ctrl ? ctrl.signal : undefined,
    });
    let data = null;
    try { data = await res.json(); } catch (err) { /* ignore */ }
    if (!res.ok || !data || data.ok !== true) {
      return { ok: false, status: res.status, error: (data && data.error) || 'http' };
    }
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err && err.name === 'AbortError' ? 'timeout' : 'network' };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** 经共享中转上传短链；返回 { ok, id, dk, bytes } 或 { ok:false, error, status } */
export async function uploadShareViaRelay(doc) {
  if (!shareRelayUrl()) return { ok: false, error: 'no-relay' };
  const res = await postRelay({ op: 'share', doc }, 35000);
  if (!res.ok) return res;
  const d = res.data || {};
  if (!isShareId(d.id) || typeof d.dk !== 'string' || d.dk.length < 8) return { ok: false, error: 'bad-response' };
  return { ok: true, id: d.id, dk: d.dk, bytes: JSON.stringify(doc).length };
}

/** 经共享中转删除短链（凭生成时拿到的删除密钥 dk）；返回 { ok } 或 { ok:false, error, status } */
export async function deleteShareViaRelay(id, dk) {
  if (!isShareId(id) || typeof dk !== 'string' || !dk) return { ok: false, error: 'bad-id' };
  const res = await postRelay({ op: 'delete', id, dk }, 15000);
  if (res.ok) return { ok: true };
  return { ok: false, status: res.status, error: res.error || 'http' };
}
const API_BASE = `https://api.github.com/repos/${SHARE_OWNER}/${SHARE_REPO}`;
// 客户读取短链数据的三条通道（按顺序尝试；同一份文件，无需登录、均允许跨域）：
// 1) raw.githubusercontent.com —— 最快，GitHub 官方 raw
// 2) cdn.jsdelivr.net —— 全球 CDN 兜底（raw 在某些网络下不可达时）
// 3) api.github.com —— GitHub API 兜底（匿名限流 60 次/小时，仅作最后手段）
const DOC_SOURCES = [
  { name: 'raw', url: (id) => `https://raw.githubusercontent.com/${SHARE_OWNER}/${SHARE_REPO}/${SHARE_BRANCH}/${SHARE_DIR}/${id}.json`, headers: {} },
  { name: 'jsdelivr', url: (id) => `https://cdn.jsdelivr.net/gh/${SHARE_OWNER}/${SHARE_REPO}@${SHARE_BRANCH}/${SHARE_DIR}/${id}.json`, headers: {} },
  { name: 'api', url: (id) => `${API_BASE}/contents/${SHARE_DIR}/${id}.json`, headers: { Accept: 'application/vnd.github.raw' } },
];

/** 生成 10 位随机 id（去掉 0/O/1/l/I 等易混字符，约 59 bit 随机量，不可枚举） */
export function makeShareId() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = new Uint8Array(10);
  try {
    crypto.getRandomValues(bytes);
  } catch (err) {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

export function isShareId(id) {
  return typeof id === 'string' && SHARE_ID_RE.test(id);
}

/** 读取当前 hash 里的短链 id（#s=<id>）；不是短链则返回 '' */
export function shareIdFromHash(hash) {
  if (typeof hash !== 'string') return '';
  const m = /^#?s=([A-Za-z0-9]{8,24})$/.exec(hash.trim());
  return m ? m[1] : '';
}

// ------------------------------------------------------------------ 令牌（仅存在业务本机）

export function getShareToken() {
  try {
    const t = localStorage.getItem(SHARE_TOKEN_KEY) || '';
    return /^(ghp_|gho_|github_pat_)[A-Za-z0-9_]+$/.test(t) ? t : '';
  } catch (err) {
    return '';
  }
}

export function setShareToken(token) {
  try {
    localStorage.setItem(SHARE_TOKEN_KEY, token);
    return true;
  } catch (err) {
    return false;
  }
}

export function clearShareToken() {
  try { localStorage.removeItem(SHARE_TOKEN_KEY); } catch (err) { /* ignore */ }
}

export function looksLikeGithubToken(token) {
  return typeof token === 'string' && /^(ghp_|gho_|github_pat_)[A-Za-z0-9_]{20,}$/.test(token.trim());
}

/**
 * 一键配置链接：#setup=<token>（token 在 hash 里，不会随请求发给服务器）。
 * 只接受合法格式的令牌；不是配置链接或格式不对时返回 ''，页面按普通地址加载。
 */
export function setupTokenFromHash(hash) {
  if (typeof hash !== 'string') return '';
  const m = /^#setup=([A-Za-z0-9_]+)$/.exec(hash.trim());
  if (!m) return '';
  const token = m[1];
  return looksLikeGithubToken(token) ? token : '';
}

/** 校验令牌是否可读写 aurora-shares（GET 仓库信息，看 push 权限） */
export async function checkShareToken(token) {
  const t = String(token || '').trim();
  if (!looksLikeGithubToken(t)) return { ok: false, reason: 'format' };
  try {
    const res = await fetch(API_BASE, {
      headers: { Authorization: `Bearer ${t}`, Accept: 'application/vnd.github+json' },
      cache: 'no-store',
      credentials: 'omit',
    });
    if (res.status === 401) return { ok: false, reason: 'bad-token' };
    if (res.status === 404) return { ok: false, reason: 'no-repo' };
    if (!res.ok) return { ok: false, reason: 'http', status: res.status };
    const j = await res.json();
    const push = !!(j && j.permissions && j.permissions.push);
    return { ok: push, reason: push ? '' : 'no-push', fullName: j.full_name };
  } catch (err) {
    return { ok: false, reason: 'network' };
  }
}

// ------------------------------------------------------------------ 文档格式与校验

const MAX_PHOTO_URL_LEN = 700000;
const PHOTO_URL_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;

function isSafePhotoUrl(s) {
  return typeof s === 'string' && s.length <= MAX_PHOTO_URL_LEN && PHOTO_URL_RE.test(s);
}

/** 编辑端：把当前配置与照片（dataURL）组装成短链文档 */
export function buildShareDoc(config, photoUrls) {
  return {
    v: 1,
    c: {
      theme: config.theme,
      l1: config.line1,
      l2: config.line2,
      to: config.to,
      font: config.font,
      size: config.fontSize,
      color: config.color,
      bgm: BGM_TRACKS[config.bgm] ? config.bgm : '',
      lang: PURE_LANGS[config.lang] ? config.lang : 'en',
    },
    p: (Array.isArray(photoUrls) ? photoUrls : []).filter(isSafePhotoUrl).slice(0, MAX_PHOTOS),
    t: Date.now(),
  };
}

/** 客户/编辑端：校验云端文档；无效返回 null。返回结构与 decodeSharePayload 相同 */
export function parseShareDocument(obj) {
  try {
    if (!obj || typeof obj !== 'object' || obj.v !== 1) return null;
    const c = obj.c;
    if (!c || typeof c !== 'object') return null;
    if (!THEMES[c.theme]) return null;
    const str = (v) => (typeof v === 'string' ? v : '');
    const raw = {
      theme: c.theme,
      line1: str(c.l1),
      line2: str(c.l2),
      to: str(c.to),
      font: FONTS[c.font] ? c.font : DEFAULT_CONFIG.font,
      fontSize: c.size,
      color: c.color,
      bgm: BGM_TRACKS[c.bgm] ? c.bgm : '',
      lang: PURE_LANGS[c.lang] ? c.lang : 'en',
    };
    const config = sanitizeConfig(raw, { ...DEFAULT_CONFIG, line1: '', line2: '', to: '' });
    const photos = (Array.isArray(obj.p) ? obj.p : []).filter(isSafePhotoUrl).slice(0, MAX_PHOTOS);
    return { config, mode: 'view', photos };
  } catch (err) {
    return null;
  }
}

// ------------------------------------------------------------------ 云端读写

function bytesToBase64(bytes) {
  let bin = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  }
  return btoa(bin);
}

/** 上传短链文档；返回 { ok, sha, error } */
export async function uploadShareDoc(token, id, doc) {
  if (!isShareId(id)) return { ok: false, error: 'bad-id' };
  const json = JSON.stringify(doc);
  const content = bytesToBase64(new TextEncoder().encode(json));
  try {
    const res = await fetch(`${API_BASE}/contents/${SHARE_DIR}/${id}.json`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
      credentials: 'omit',
      body: JSON.stringify({ message: `share: ${id}`, content, branch: SHARE_BRANCH }),
    });
    if (res.ok) {
      let sha = '';
      try {
        const j = await res.json();
        sha = (j && j.content && j.content.sha) || '';
      } catch (err) { /* ignore */ }
      return { ok: true, sha, bytes: json.length };
    }
    const status = res.status;
    let code = '';
    try {
      const j = await res.json();
      code = (j && j.message) || '';
    } catch (err) { /* ignore */ }
    return { ok: false, status, code };
  } catch (err) {
    return { ok: false, error: 'network' };
  }
}

/** 删除短链文档（需要 sha；没有就先取一次） */
export async function deleteShareDoc(token, id, sha) {
  if (!isShareId(id)) return { ok: false, error: 'bad-id' };
  try {
    let targetSha = sha;
    if (!targetSha) {
      const head = await fetch(`${API_BASE}/contents/${SHARE_DIR}/${id}.json`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
        cache: 'no-store',
        credentials: 'omit',
      });
      if (head.ok) {
        const j = await head.json();
        targetSha = j && j.sha;
      } else if (head.status === 404) {
        return { ok: true, gone: true };
      }
    }
    if (!targetSha) return { ok: false, error: 'no-sha' };
    const res = await fetch(`${API_BASE}/contents/${SHARE_DIR}/${id}.json`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
      credentials: 'omit',
      body: JSON.stringify({ message: `delete share: ${id}`, sha: targetSha, branch: SHARE_BRANCH }),
    });
    if (res.ok || res.status === 404) return { ok: true };
    return { ok: false, status: res.status };
  } catch (err) {
    return { ok: false, error: 'network' };
  }
}

/** 客户打开短链时读取：依次尝试 raw → jsDelivr → GitHub API；返回 { ok, payload, via } 或 { ok:false, reason } */
export async function fetchShareDoc(id) {
  if (!isShareId(id)) return { ok: false, reason: 'bad-id' };
  let lastReason = 'network';
  for (const src of DOC_SOURCES) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => { if (ctrl) ctrl.abort(); }, 8000);
    try {
      const res = await fetch(src.url(id), {
        headers: src.headers,
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: ctrl ? ctrl.signal : undefined,
      });
      if (res.status === 404) return { ok: false, reason: 'not-found' }; // 文件不存在（或已删除），换通道也没用
      if (!res.ok) { lastReason = 'http'; continue; }
      const text = await res.text();
      if (!text || text.length > 2000000) { lastReason = 'invalid'; continue; }
      let obj = null;
      try { obj = JSON.parse(text); } catch (err) { lastReason = 'invalid'; continue; }
      const payload = parseShareDocument(obj);
      if (!payload) { lastReason = 'invalid'; continue; }
      return { ok: true, payload, via: src.name };
    } catch (err) {
      lastReason = err && err.name === 'AbortError' ? 'timeout' : 'network';
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, reason: lastReason };
}

/** 根据浏览器语言猜测用于提示的界面语言（15 种之一，默认英语） */
export function guessPureLang(tag) {
  const t = String(tag || '').toLowerCase();
  if (t.startsWith('zh')) return /tw|hk|mo|hant/.test(t) ? 'zh-Hant' : 'zh';
  if (t.startsWith('ja')) return 'ja';
  if (t.startsWith('vi')) return 'vi';
  if (t.startsWith('fil') || t.startsWith('tl')) return 'fil';
  if (t.startsWith('es')) return 'es';
  if (t.startsWith('it')) return 'it';
  if (t.startsWith('fr')) return 'fr';
  if (t.startsWith('de')) return 'de';
  if (t.startsWith('pt')) return 'pt';
  if (t.startsWith('nl')) return 'nl';
  if (t.startsWith('pl')) return 'pl';
  if (t.startsWith('ru')) return 'ru';
  if (t.startsWith('ar')) return 'ar';
  return 'en';
}
