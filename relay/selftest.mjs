// 本地验证共享中转（Cloudflare Worker 版 + 腾讯云函数版）的逻辑；不联网，mock GitHub API。
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import worker from './cloudflare/worker.js';

const require = createRequire(import.meta.url);
const tencent = require('./tencent/index.js');

const GH = { token: 'github_pat_MOCK_TOKEN_1234567890', files: new Map(), reqs: [], fail: 0 };
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  if (!u.startsWith('https://api.github.com/')) return realFetch(url, init);
  const method = init.method || 'GET';
  const m = /\/repos\/daylightchristmas\/aurora-shares\/contents\/s\/([A-Za-z0-9]+)\.json$/.exec(u);
  const id = m ? m[1] : '';
  const jb = init.body ? JSON.parse(init.body) : null;
  GH.reqs.push({ method, id, auth: (init.headers || {}).Authorization || '', body: jb });
  if (GH.fail) return new Response(JSON.stringify({ message: 'fail' }), { status: GH.fail });
  const authOk = (init.headers || {}).Authorization === `Bearer ${GH.token}`;
  if (!authOk) return new Response(JSON.stringify({ message: 'Bad credentials' }), { status: 401 });
  if (method === 'PUT') {
    const text = Buffer.from(jb.content, 'base64').toString('utf8');
    GH.files.set(id, { text, sha: 'sha-' + id });
    return new Response(JSON.stringify({ content: { sha: 'sha-' + id, size: text.length } }), { status: 201 });
  }
  if (method === 'GET') {
    if (!GH.files.has(id)) return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 });
    return new Response(JSON.stringify({ sha: GH.files.get(id).sha }), { status: 200 });
  }
  if (method === 'DELETE') {
    if (!GH.files.has(id)) return new Response(null, { status: 404 });
    assert.equal(jb.sha, GH.files.get(id).sha);
    GH.files.delete(id);
    return new Response(JSON.stringify({ content: null }), { status: 200 });
  }
  return new Response('{}', { status: 404 });
};

const env = { GH_TOKEN: GH.token };
const ORIGIN = 'https://daylightchristmas.github.io';
const photo = 'data:image/jpeg;base64,' + 'A'.repeat(200);
const doc = { v: 1, c: { theme: 'rose', l1: '圣诞快乐', l2: '第二行', to: 'Elena', font: 'kai', size: 50, color: '#ffccdd', bgm: 'waltz', lang: 'es' }, p: [photo, 'javascript:alert(1)', 'data:image/png;base64,AAAA'], t: 1 };

async function callWorker(payload, { origin = ORIGIN, method = 'POST', envObj = env } = {}) {
  const req = new Request('https://aurora-share.example.workers.dev/', {
    method,
    headers: origin ? { Origin: origin, 'Content-Type': 'text/plain;charset=UTF-8' } : {},
    body: method === 'POST' ? JSON.stringify(payload) : undefined,
  });
  const res = await worker.fetch(req, envObj);
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch (e) { /* ignore */ }
  return { status: res.status, json, headers: res.headers };
}

async function callTencent(payload, { origin = ORIGIN, envVars = { GH_TOKEN: GH.token } } = {}) {
  const saved = { ...process.env };
  delete process.env.GH_TOKEN; delete process.env.RELAY_SECRET;
  Object.assign(process.env, envVars);
  try {
    const out = await tencent.main({
      httpMethod: 'POST',
      headers: { origin, 'content-type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(payload),
      isBase64Encoded: false,
    });
    let json = null; try { json = JSON.parse(out.body); } catch (e) { /* ignore */ }
    return { status: out.statusCode, json, headers: out.headers };
  } finally {
    process.env = saved;
  }
}

for (const [name, call] of [['worker', callWorker], ['tencent', callTencent]]) {
  GH.files.clear(); GH.reqs.length = 0;
  const hg = (h, k) => (typeof h.get === 'function' ? h.get(k) : (h[k] !== undefined ? h[k] : Object.entries(h).find(([kk]) => kk.toLowerCase() === k)?.[1]));
  if (name === 'worker') {
    const r = await callWorker(null, { method: 'GET' });
    assert.equal(r.status, 200); assert.equal(r.json.ok, true); assert.equal(r.json.service, 'aurora-share-relay');
  }
  const badOrigin = await call({ op: 'share', doc }, { origin: 'https://evil.example' });
  assert.equal(badOrigin.status, 403); assert.equal(badOrigin.json.error, 'bad-origin');
  assert.equal(hg(badOrigin.headers, 'access-control-allow-origin'), 'https://evil.example', name);

  const badDoc = await call({ op: 'share', doc: { v: 1, c: { l1: 'no theme' } } });
  assert.equal(badDoc.status, 400); assert.equal(badDoc.json.error, 'bad-doc');

  const shared = await call({ op: 'share', doc });
  assert.equal(shared.status, 200, JSON.stringify(shared.json));
  assert.equal(shared.json.ok, true);
  assert.match(shared.json.id, /^[A-Za-z0-9]{10}$/);
  assert.ok(shared.json.dk.length >= 20);
  assert.equal(hg(shared.headers, 'access-control-allow-origin'), ORIGIN, name);
  const stored = JSON.parse(GH.files.get(shared.json.id).text);
  assert.equal(stored.c.theme, 'rose'); assert.equal(stored.c.l1, '圣诞快乐'); assert.equal(stored.c.size, 50);
  assert.equal(stored.p.length, 1); assert.equal(stored.p[0], photo); // 非 jpeg / 非 data url 被丢弃
  const put = GH.reqs.find((r) => r.method === 'PUT');
  assert.equal(put.auth, `Bearer ${GH.token}`);
  assert.equal(put.body.branch, 'main');

  const badDel = await call({ op: 'delete', id: shared.json.id, dk: 'wrong-key-1234567890' });
  assert.equal(badDel.status, 403); assert.equal(badDel.json.error, 'bad-key');
  assert.ok(GH.files.has(shared.json.id));

  const del = await call({ op: 'delete', id: shared.json.id, dk: shared.json.dk });
  assert.equal(del.status, 200); assert.equal(del.json.ok, true);
  assert.ok(!GH.files.has(shared.json.id));

  const delAgain = await call({ op: 'delete', id: shared.json.id, dk: shared.json.dk });
  assert.equal(delAgain.json.ok, true); assert.equal(delAgain.json.gone, true);

  const noToken = await call({ op: 'share', doc }, { envObj: {} });
  if (name === 'worker') { assert.equal(noToken.status, 500); assert.equal(noToken.json.error, 'no-token'); }

  GH.fail = 401;
  const gh401 = await call({ op: 'share', doc });
  assert.equal(gh401.status, 502); assert.equal(gh401.json.error, 'unauthorized');
  GH.fail = 0;
  console.log('relay logic OK:', name);
}
globalThis.fetch = realFetch;
console.log('ALL RELAY LOGIC TESTS PASSED');
