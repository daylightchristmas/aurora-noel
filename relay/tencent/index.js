'use strict';
// Aurora Noel 纯享短链 · 共享中转（腾讯云 CloudBase 云函数 / SCF 适配版，Node.js 18+ 运行时）
// 作用：把写入 GitHub（daylightchristmas/aurora-shares）的令牌收在这里，业务 / 同事的浏览器
// 就无需配置任何令牌，打开网页点「生成短链」即可。部署步骤见 relay/README.md。
//
// 环境变量（云函数 → 函数配置 → 环境变量）：
//   GH_TOKEN      必填。fine-grained GitHub 令牌，仅对 aurora-shares 有 Contents: Read and write。
//   RELAY_SECRET  可选。删除密钥的签名盐；不填则用 GH_TOKEN。
//
// 需要在云函数控制台开启「HTTP 访问服务 / 函数 URL」并勾选「集成响应」（返回 statusCode/headers/body）。

const crypto = require('node:crypto');

const OWNER = 'daylightchristmas';
const REPO = 'aurora-shares';
const BRANCH = 'main';
const DIR = 's';

const MAX_BODY_BYTES = 1500000;
const MAX_PHOTOS = 6;
const MAX_PHOTO_LEN = 700000;
const PHOTO_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
const ID_RE = /^[A-Za-z0-9]{8,24}$/;
const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

const ALLOWED_ORIGINS = [
  'https://daylightchristmas.github.io',
  'http://127.0.0.1:8137',
  'http://localhost:8137',
];
const ALLOW_LOCALHOST_ANY_PORT = true;

function originAllowed(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  if (ALLOW_LOCALHOST_ANY_PORT) {
    try {
      const u = new URL(origin);
      return (u.protocol === 'http:' || u.protocol === 'https:') && (u.hostname === 'localhost' || u.hostname === '127.0.0.1');
    } catch (e) { return false; }
  }
  return false;
}

function makeResponder(origin) {
  const cors = {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
  return (status, obj, extra) => ({
    isBase64Encoded: false,
    statusCode: status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors, ...(extra || {}) },
    body: typeof obj === 'string' ? obj : JSON.stringify(obj),
  });
}

function err(error, status) {
  return { status, body: { ok: false, error } };
}

function makeId() {
  const bytes = crypto.randomBytes(10);
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  return out;
}

function deleteKey(secret, id) {
  return crypto.createHmac('sha256', secret).update('delete:' + id).digest('base64url').slice(0, 22);
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function cleanDoc(doc) {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc) || doc.v !== 1) return null;
  const c = doc.c;
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
  const theme = str(c.theme, 32);
  if (!theme) return null;
  let size = Number(c.size);
  if (!isFinite(size)) size = 0;
  size = Math.max(8, Math.min(400, Math.round(size)));
  const photos = (Array.isArray(doc.p) ? doc.p : [])
    .filter((u) => typeof u === 'string' && u.length <= MAX_PHOTO_LEN && PHOTO_RE.test(u))
    .slice(0, MAX_PHOTOS);
  return {
    v: 1,
    c: {
      theme,
      l1: str(c.l1, 200),
      l2: str(c.l2, 200),
      to: str(c.to, 80),
      font: str(c.font, 32),
      size,
      color: str(c.color, 16),
      bgm: str(c.bgm, 32),
      lang: str(c.lang, 16),
    },
    p: photos,
    t: Date.now(),
  };
}

async function github(token, method, path, body) {
  const res = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'aurora-share-relay',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch (e) { /* ignore */ }
  return { status: res.status, ok: res.ok, data };
}

function ghErr(g) {
  if (g.status === 401) return err('unauthorized', 502);
  if (g.status === 403) {
    const m = (g.data && g.data.message) || '';
    return /rate limit/i.test(m) ? err('rate-limited', 502) : err('unauthorized', 502);
  }
  if (g.status === 404) return err('no-repo', 502);
  if (g.status === 409 || g.status === 422) return err('conflict', 502);
  return err('github-error', 502);
}

async function handleShare(token, secret, doc) {
  const clean = cleanDoc(doc);
  if (!clean) return err('bad-doc', 400);
  const id = makeId();
  const dk = deleteKey(secret, id);
  const content = Buffer.from(JSON.stringify(clean), 'utf8').toString('base64');
  const g = await github(token, 'PUT', `contents/${DIR}/${id}.json`, { message: `share: ${id}`, content, branch: BRANCH });
  if (!g.ok) return ghErr(g);
  return { status: 200, body: { ok: true, id, dk, bytes: content.length } };
}

async function handleDelete(token, secret, id, dk) {
  if (typeof id !== 'string' || !ID_RE.test(id)) return err('bad-id', 400);
  const want = deleteKey(secret, id);
  if (!safeEqual(String(dk || ''), want)) return err('bad-key', 403);
  const head = await github(token, 'GET', `contents/${DIR}/${id}.json`);
  if (head.status === 404) return { status: 200, body: { ok: true, gone: true } };
  if (!head.ok) return ghErr(head);
  const sha = head.data && head.data.sha;
  if (!sha) return err('github-error', 502);
  const del = await github(token, 'DELETE', `contents/${DIR}/${id}.json`, { message: `delete share: ${id}`, sha, branch: BRANCH });
  if (del.ok || del.status === 404) return { status: 200, body: { ok: true } };
  return ghErr(del);
}

function lowerHeaders(h) {
  const out = {};
  if (h && typeof h === 'object') {
    for (const k of Object.keys(h)) out[String(k).toLowerCase()] = h[k];
  }
  return out;
}

async function handler(event) {
  const ev = event || {};
  const rc = ev.requestContext || {};
  const rcHttp = rc.http || {};
  const method = String(ev.httpMethod || rcHttp.method || (ev.RequestContext && ev.RequestContext.httpMethod) || '').toUpperCase();
  const headers = lowerHeaders(ev.headers || rcHttp.headers || {});
  const origin = headers.origin || '';
  const respond = makeResponder(origin);

  if (!method || method === 'GET') return respond(200, { ok: true, service: 'aurora-share-relay', version: 1 });
  if (method === 'OPTIONS') return respond(204, '', { 'Access-Control-Max-Age': '600' });
  if (method !== 'POST') return respond(405, { ok: false, error: 'method' });

  if (!originAllowed(origin)) return respond(403, { ok: false, error: 'bad-origin' });
  const token = process.env.GH_TOKEN || '';
  if (!token) return respond(500, { ok: false, error: 'no-token' });
  if (typeof fetch !== 'function') return respond(500, { ok: false, error: 'runtime-too-old' });
  const secret = process.env.RELAY_SECRET || token;

  let raw = ev.body || '';
  if (ev.isBase64Encoded) raw = Buffer.from(raw, 'base64').toString('utf8');
  if (raw.length > MAX_BODY_BYTES) return respond(413, { ok: false, error: 'too-large' });

  let body = null;
  try { body = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return respond(400, { ok: false, error: 'bad-request' }); }
  if (!body || typeof body !== 'object') return respond(400, { ok: false, error: 'bad-request' });

  let out;
  if (body.op === 'share') out = await handleShare(token, secret, body.doc);
  else if (body.op === 'delete') out = await handleDelete(token, secret, body.id, body.dk);
  else out = err('bad-op', 400);
  return respond(out.status, out.body);
}

exports.main = handler;         // CloudBase 云函数入口
exports.main_handler = handler; // SCF / 函数 URL 入口
