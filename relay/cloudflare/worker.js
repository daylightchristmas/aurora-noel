// Aurora Noel 纯享短链 · 共享中转（Cloudflare Worker）
// 作用：把写入 GitHub（daylightchristmas/aurora-shares）的令牌收在这里，业务 / 同事的浏览器
// 就无需配置任何令牌，打开网页点「生成短链」即可。部署步骤见 relay/README.md。
//
// 需要配置的环境变量（Worker → Settings → Variables and Secrets）：
//   GH_TOKEN      必填（Secret）。fine-grained GitHub 令牌，仅对 aurora-shares 有 Contents: Read and write。
//   RELAY_SECRET  可选（Secret）。删除密钥的签名盐；不填则用 GH_TOKEN。
//
// 接口：对 Worker 地址 POST 一段 JSON
//   { "op": "share",  "doc": { v:1, c:{...}, p:[...], t } }  → { ok:true, id:"<10 位>", dk:"<删除密钥>" }
//   { "op": "delete", "id": "<10 位>", "dk": "<删除密钥>" } → { ok:true }
// GET 该地址返回 { ok:true, service:"aurora-share-relay" }，用来确认部署成功。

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

// 允许调用本中转的网页来源。绑定了自定义域名或换了站点地址时，把新来源加进来。
const ALLOWED_ORIGINS = [
  'https://daylightchristmas.github.io',
  'http://127.0.0.1:8137',
  'http://localhost:8137',
];
const ALLOW_LOCALHOST_ANY_PORT = true; // 便于本地预览

function originAllowed(origin) {
  if (!origin) return true; // 非浏览器调用（curl 自测）；浏览器跨站请求一定带 Origin
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  if (ALLOW_LOCALHOST_ANY_PORT) {
    try {
      const u = new URL(origin);
      return (u.protocol === 'http:' || u.protocol === 'https:') && (u.hostname === 'localhost' || u.hostname === '127.0.0.1');
    } catch (e) { return false; }
  }
  return false;
}

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

function json(obj, status, extra) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...(extra || {}) },
  });
}

function err(error, status) {
  return { status, body: { ok: false, error } };
}

function bytesToBase64(bytes) {
  let bin = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(bin);
}

function makeId() {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  return out;
}

async function deleteKey(secret, id) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('delete:' + id));
  let bin = '';
  const b = new Uint8Array(sig);
  for (let i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 22);
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// 只保留已知字段并限制长度 / 类型，照片只接受 420px 档 JPEG data URL；其余一律丢弃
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

async function github(env, method, path, body) {
  const res = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${env.GH_TOKEN}`,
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

async function handleShare(env, doc) {
  const clean = cleanDoc(doc);
  if (!clean) return err('bad-doc', 400);
  const id = makeId();
  const dk = await deleteKey(env.RELAY_SECRET || env.GH_TOKEN, id);
  const content = bytesToBase64(new TextEncoder().encode(JSON.stringify(clean)));
  const g = await github(env, 'PUT', `contents/${DIR}/${id}.json`, { message: `share: ${id}`, content, branch: BRANCH });
  if (!g.ok) return ghErr(g);
  return { status: 200, body: { ok: true, id, dk, bytes: content.length } };
}

async function handleDelete(env, id, dk) {
  if (typeof id !== 'string' || !ID_RE.test(id)) return err('bad-id', 400);
  const want = await deleteKey(env.RELAY_SECRET || env.GH_TOKEN, id);
  if (!safeEqual(String(dk || ''), want)) return err('bad-key', 403);
  const head = await github(env, 'GET', `contents/${DIR}/${id}.json`);
  if (head.status === 404) return { status: 200, body: { ok: true, gone: true } };
  if (!head.ok) return ghErr(head);
  const sha = head.data && head.data.sha;
  if (!sha) return err('github-error', 502);
  const del = await github(env, 'DELETE', `contents/${DIR}/${id}.json`, { message: `delete share: ${id}`, sha, branch: BRANCH });
  if (del.ok || del.status === 404) return { status: 200, body: { ok: true } };
  return ghErr(del);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const cors = corsHeaders(origin);
    const respond = (out) => json(out.body, out.status, cors);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method === 'GET') return json({ ok: true, service: 'aurora-share-relay', version: 1 }, 200, cors);
    if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405, cors);
    if (!originAllowed(origin)) return json({ ok: false, error: 'bad-origin' }, 403, cors);
    if (!env.GH_TOKEN) return json({ ok: false, error: 'no-token' }, 500, cors);

    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return json({ ok: false, error: 'too-large' }, 413, cors);
    let body = null;
    try { body = JSON.parse(raw); } catch (e) { return json({ ok: false, error: 'bad-request' }, 400, cors); }
    if (!body || typeof body !== 'object') return json({ ok: false, error: 'bad-request' }, 400, cors);

    if (body.op === 'share') return respond(await handleShare(env, body.doc));
    if (body.op === 'delete') return respond(await handleDelete(env, body.id, body.dk));
    return json({ ok: false, error: 'bad-op' }, 400, cors);
  },
};
