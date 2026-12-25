<?php
// Aurora Noel 纯享短链 · 共享中转（单文件 PHP 版，适用于公司现有网站 / 虚拟主机）
//
// 用法：把本文件放到支持 PHP（带 curl 扩展）的网站目录，例如 https://www.example.com/aurora-relay.php
//   - 推荐：在服务器环境变量（或 php-fpm / .htaccess 的 SetEnv）里配置 GH_TOKEN
//   - 或者：把下面 $GH_TOKEN_DEFAULT 直接改成你的 fine-grained GitHub 令牌
//     （仅对 daylightchristmas/aurora-shares 有 Contents: Read and write；该文件必须由 PHP 执行，不能被下载源码）
// 可选：RELAY_SECRET 环境变量 / $RELAY_SECRET_DEFAULT（删除密钥签名盐，不填则用 GH_TOKEN）
//
// 接口：POST 一段 JSON
//   { "op":"share",  "doc":{ v:1, c:{...}, p:[...], t } }  → { "ok":true, "id":"...", "dk":"..." }
//   { "op":"delete", "id":"...", "dk":"..." }               → { "ok":true }
// GET 本文件返回 { "ok":true, "service":"aurora-share-relay" }，用来确认部署成功。

$GH_TOKEN_DEFAULT = getenv('GH_TOKEN') ?: '';
$RELAY_SECRET_DEFAULT = getenv('RELAY_SECRET') ?: '';

const OWNER = 'daylightchristmas';
const REPO = 'aurora-shares';
const BRANCH = 'main';
const DIR_NAME = 's';
const MAX_BODY_BYTES = 1500000;
const MAX_PHOTOS = 6;
const MAX_PHOTO_LEN = 700000;
const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

$ALLOWED_ORIGINS = array('https://daylightchristmas.github.io', 'http://127.0.0.1:8137', 'http://localhost:8137');

function origin_allowed($origin, $allowed) {
  if ($origin === '') return true; // 非浏览器调用（curl 自测）
  if (in_array($origin, $allowed, true)) return true;
  $p = parse_url($origin);
  if ($p && isset($p['scheme'], $p['host']) && in_array($p['scheme'], array('http', 'https'), true) && in_array($p['host'], array('localhost', '127.0.0.1'), true)) return true;
  return false;
}

function respond($status, $obj, $origin) {
  http_response_code($status);
  header('Content-Type: application/json; charset=utf-8');
  header('Cache-Control: no-store');
  if ($origin !== '') header('Access-Control-Allow-Origin: ' . $origin); else header('Access-Control-Allow-Origin: *');
  header('Access-Control-Allow-Methods: POST, OPTIONS');
  header('Access-Control-Allow-Headers: content-type');
  header('Access-Control-Max-Age: 600');
  header('Vary: Origin');
  echo is_string($obj) ? $obj : json_encode($obj, JSON_UNESCAPED_UNICODE);
  exit;
}

function err_out($error, $status) {
  return array($status, array('ok' => false, 'error' => $error));
}

function make_id() {
  $bytes = random_bytes(10);
  $out = '';
  $n = strlen(ID_ALPHABET);
  for ($i = 0; $i < 10; $i++) $out .= ID_ALPHABET[ord($bytes[$i]) % $n];
  return $out;
}

function delete_key($secret, $id) {
  $raw = hash_hmac('sha256', 'delete:' . $id, $secret, true);
  return substr(rtrim(strtr(base64_encode($raw), '+/', '-_'), '='), 0, 22);
}

function clean_doc($doc) {
  if (!is_array($doc) || !isset($doc['v']) || $doc['v'] !== 1) return null;
  if (!isset($doc['c']) || !is_array($doc['c'])) return null;
  $c = $doc['c'];
  $str = function ($v, $max) { return is_string($v) ? substr($v, 0, $max) : ''; };
  $theme = $str(isset($c['theme']) ? $c['theme'] : '', 32);
  if ($theme === '') return null;
  $size = isset($c['size']) && is_numeric($c['size']) ? (int) round($c['size']) : 0;
  if ($size < 8) $size = 8; if ($size > 400) $size = 400;
  $photos = array();
  if (isset($doc['p']) && is_array($doc['p'])) {
    foreach ($doc['p'] as $u) {
      if (count($photos) >= MAX_PHOTOS) break;
      if (!is_string($u)) continue;
      if (strlen($u) > MAX_PHOTO_LEN) continue;
      if (!preg_match('#^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$#', $u)) continue;
      $photos[] = $u;
    }
  }
  return array(
    'v' => 1,
    'c' => array(
      'theme' => $theme,
      'l1' => $str(isset($c['l1']) ? $c['l1'] : '', 200),
      'l2' => $str(isset($c['l2']) ? $c['l2'] : '', 200),
      'to' => $str(isset($c['to']) ? $c['to'] : '', 80),
      'font' => $str(isset($c['font']) ? $c['font'] : '', 32),
      'size' => $size,
      'color' => $str(isset($c['color']) ? $c['color'] : '', 16),
      'bgm' => $str(isset($c['bgm']) ? $c['bgm'] : '', 32),
      'lang' => $str(isset($c['lang']) ? $c['lang'] : '', 16),
    ),
    'p' => $photos,
    't' => (int) round(microtime(true) * 1000),
  );
}

function github_req($token, $method, $path, $body) {
  $url = 'https://api.github.com/repos/' . OWNER . '/' . REPO . '/' . $path;
  $ch = curl_init($url);
  $headers = array(
    'Authorization: Bearer ' . $token,
    'Accept: application/vnd.github+json',
    'X-GitHub-Api-Version: 2022-11-28',
    'User-Agent: aurora-share-relay',
  );
  curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);
  curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
  curl_setopt($ch, CURLOPT_TIMEOUT, 25);
  curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, true);
  if ($body !== null) {
    $json = json_encode($body, JSON_UNESCAPED_UNICODE);
    $headers[] = 'Content-Type: application/json';
    curl_setopt($ch, CURLOPT_POSTFIELDS, $json);
  }
  curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
  $text = curl_exec($ch);
  $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
  curl_close($ch);
  $data = is_string($text) ? json_decode($text, true) : null;
  return array('status' => $status, 'data' => $data, 'error' => $text === false);
}

function gh_err($g) {
  $s = $g['status'];
  if ($s === 401) return err_out('unauthorized', 502);
  if ($s === 403) {
    $m = isset($g['data']['message']) ? (string) $g['data']['message'] : '';
    return stripos($m, 'rate limit') !== false ? err_out('rate-limited', 502) : err_out('unauthorized', 502);
  }
  if ($s === 404) return err_out('no-repo', 502);
  if ($s === 409 || $s === 422) return err_out('conflict', 502);
  return err_out('github-error', 502);
}

$method = isset($_SERVER['REQUEST_METHOD']) ? strtoupper($_SERVER['REQUEST_METHOD']) : '';
$origin = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '';

if ($method === 'OPTIONS') respond(204, '', $origin);
if ($method === '' || $method === 'GET') respond(200, array('ok' => true, 'service' => 'aurora-share-relay', 'version' => 1), $origin);
if ($method !== 'POST') respond(405, array('ok' => false, 'error' => 'method'), $origin);
if (!origin_allowed($origin, $ALLOWED_ORIGINS)) respond(403, array('ok' => false, 'error' => 'bad-origin'), $origin);
if ($GH_TOKEN_DEFAULT === '') respond(500, array('ok' => false, 'error' => 'no-token'), $origin);
if (!function_exists('curl_init')) respond(500, array('ok' => false, 'error' => 'no-curl'), $origin);

$raw = file_get_contents('php://input');
if (strlen($raw) > MAX_BODY_BYTES) respond(413, array('ok' => false, 'error' => 'too-large'), $origin);
$body = json_decode($raw, true);
if (!is_array($body)) respond(400, array('ok' => false, 'error' => 'bad-request'), $origin);

$secret = $RELAY_SECRET_DEFAULT !== '' ? $RELAY_SECRET_DEFAULT : $GH_TOKEN_DEFAULT;
$op = isset($body['op']) ? $body['op'] : '';

if ($op === 'share') {
  $clean = clean_doc(isset($body['doc']) ? $body['doc'] : null);
  if ($clean === null) respond(400, array('ok' => false, 'error' => 'bad-doc'), $origin);
  $id = make_id();
  $dk = delete_key($secret, $id);
  $content = base64_encode(json_encode($clean, JSON_UNESCAPED_UNICODE));
  $g = github_req($GH_TOKEN_DEFAULT, 'PUT', 'contents/' . DIR_NAME . '/' . $id . '.json', array('message' => 'share: ' . $id, 'content' => $content, 'branch' => BRANCH));
  if ($g['status'] < 200 || $g['status'] >= 300) { $e = gh_err($g); respond($e[0], $e[1], $origin); }
  respond(200, array('ok' => true, 'id' => $id, 'dk' => $dk, 'bytes' => strlen($content)), $origin);
}

if ($op === 'delete') {
  $id = isset($body['id']) ? $body['id'] : '';
  $dk = isset($body['dk']) ? (string) $body['dk'] : '';
  if (!is_string($id) || !preg_match('#^[A-Za-z0-9]{8,24}$#', $id)) respond(400, array('ok' => false, 'error' => 'bad-id'), $origin);
  $want = delete_key($secret, $id);
  if (!hash_equals($want, $dk)) respond(403, array('ok' => false, 'error' => 'bad-key'), $origin);
  $head = github_req($GH_TOKEN_DEFAULT, 'GET', 'contents/' . DIR_NAME . '/' . $id . '.json', null);
  if ($head['status'] === 404) respond(200, array('ok' => true, 'gone' => true), $origin);
  if ($head['status'] < 200 || $head['status'] >= 300) { $e = gh_err($head); respond($e[0], $e[1], $origin); }
  $sha = isset($head['data']['sha']) ? $head['data']['sha'] : '';
  if ($sha === '') respond(502, array('ok' => false, 'error' => 'github-error'), $origin);
  $del = github_req($GH_TOKEN_DEFAULT, 'DELETE', 'contents/' . DIR_NAME . '/' . $id . '.json', array('message' => 'delete share: ' . $id, 'sha' => $sha, 'branch' => BRANCH));
  if ($del['status'] === 404 || ($del['status'] >= 200 && $del['status'] < 300)) respond(200, array('ok' => true), $origin);
  $e = gh_err($del); respond($e[0], $e[1], $origin);
}

respond(400, array('ok' => false, 'error' => 'bad-op'), $origin);
