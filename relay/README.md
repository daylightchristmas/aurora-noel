# 共享短链中转（relay）

纯享短链的写入（把配置 + 最多 6 张 420px 照片存到公开仓库 `daylightchristmas/aurora-shares`）默认需要一台设备在浏览器里粘贴 GitHub 令牌。把写入收进一个很小的**中转服务**后，业务 / 同事**任何电脑、任何浏览器打开网页点「生成短链」就能用，不需要任何配置**。

中转只做一件事：验证并转发写入 / 删除请求，**令牌只存在中转服务的环境变量里**，不下发到网页。客户阅读短链仍走原来的 GitHub 静态文件（`raw.githubusercontent.com` → jsDelivr → GitHub API），不经过中转。

```
同事浏览器 ──POST 配置+照片──► 中转（Worker / 云函数 / PHP）──PUT/DELETE──► GitHub 仓库 daylightchristmas/aurora-shares
客户浏览器 ──GET s/<id>.json──► raw.githubusercontent.com（→ jsDelivr → GitHub API）
```

## 接口约定（三种实现完全一致）

- 对同一地址 `POST` 一段 JSON 文本（`Content-Type: text/plain`，免预检）：
  - 生成：`{"op":"share","doc":{"v":1,"c":{…},"p":[…],"t":…}}` → 返回 `{"ok":true,"id":"<10 位>","dk":"<删除密钥>"}`
  - 删除：`{"op":"delete","id":"<10 位>","dk":"<删除密钥>"}` → 返回 `{"ok":true}`
- `GET` 同一地址返回 `{"ok":true,"service":"aurora-share-relay","version":1}`，用浏览器打开即可确认部署成功。
- 删除必须带生成时返回的 `dk`（HMAC-SHA256 签名，密钥为中转里的 `RELAY_SECRET` 或 `GH_TOKEN`），所以别人拿到短链也无法调用中转删除它。
- 只接受白名单里的网页来源（`Origin`）：`https://daylightchristmas.github.io` 与本机开发端口；换了域名时改各实现顶部的 `ALLOWED_ORIGINS`。
- 照片只收 `data:image/jpeg;base64,…`（≤ 700,000 字符、≤ 6 张），其余字段只保留短链文档用到的 9 个配置项并限制长度；请求体上限 1.5 MB。

## 选哪个平台

| 平台 | 文件 | 适合 | 备注 |
| --- | --- | --- | --- |
| 腾讯云 CloudBase 云函数 / SCF | `relay/tencent/index.js` | 同事和客户主要在中国大陆 | 国内访问稳定；需腾讯云账号（微信扫码即可注册，通常需实名）。**免费体验版不支持 HTTP 网关**（能建路由，但访问默认域名一律返回 `INVALID_ENV`，控制台「测试」报 `Failed to fetch`），需升级个人版（约 ¥19.9/月，体验版云函数执行超时也被锁在 3 秒）或绑已备案自定义域名 |
| 公司现有网站（PHP 主机） | `relay/php/relay.php` | 公司已有网站 / 虚拟主机且支持 PHP + curl | 最快：上传一个文件、填一次令牌即可 |
| Cloudflare Worker | `relay/cloudflare/worker.js` | 有 Cloudflare 账号、或有自己的域名可绑到 Cloudflare | 免费、部署最简单；但 `*.workers.dev` 在中国大陆经常打不开，同事若都在国内建议绑自定义域名或改用上面两种 |

> 中转只是**写入**通道。同事在国内若打不开 `workers.dev`，生成短链会失败；客户的阅读走 GitHub 域，本来就是另一条链路（详见主 README 第 8 节第 16 条）。

## 部署步骤

### A. 腾讯云 CloudBase 云函数（推荐国内团队）

1. 打开 <https://console.cloud.tencent.com/cloudbase>（微信扫码登录），按提示开通云开发 CloudBase，新建环境（2026 年起体验版需公众号兑换码）。**注意：免费体验版不支持 HTTP 网关**——路由能建、开关能开，但公网访问一律 `INVALID_ENV`；要跑通需在「套餐用量」把环境升级为个人版（限时约 ¥19.9/月，升级后不可退回免费版），或改走其他平台。
2. 进入环境 → **云函数** → 新建云函数：
   - 函数名称：`aurora-share-relay`
   - 运行环境：**Node.js 18** 或更高
   - 创建方式：空白函数 / 在线编辑，把 `relay/tencent/index.js` 全部内容粘贴进去，保存并部署（上传部署）。
3. **函数配置 → 环境变量**：新增 `GH_TOKEN` = 你的 fine-grained GitHub 令牌（仅对 `daylightchristmas/aurora-shares` 有 Contents: Read and write；复用你之前建好的那条即可，过期了换一条新的）。可选 `RELAY_SECRET` = 任意长随机串（作为删除签名盐，不填则用 `GH_TOKEN`）。
4. **访问入口**：给该云函数开启 **HTTP 访问服务 / 函数 URL**（返回格式选**集成响应**，即原样返回 `statusCode / headers / body`），记下公网地址（形如 `https://…tcloudbase.com/…` 或 `https://…ap-guangzhou.tencentscf.com/…`）。
   - 若你的控制台只提供 SCF 的「函数 URL」：同样选 Node 18 运行时，入口用 `index.main_handler`。
5. 浏览器打开这个地址：看到 `{"ok":true,"service":"aurora-share-relay","version":1}` 即成功。

### B. 公司现有 PHP 网站 / 虚拟主机

1. 把 `relay/php/relay.php` 上传到网站目录（例如 `https://www.你的域名.com/aurora-relay.php`）。
2. 打开该文件，把顶部 `$GH_TOKEN_DEFAULT = getenv('GH_TOKEN') ?: '';` 这一行改成 `getenv('GH_TOKEN') ?: 'github_pat_你的令牌';`（或让服务器环境变量 `GH_TOKEN` 生效）。
3. 确认该文件是被 PHP **执行**而不是被下载（访问 `https://…/aurora-relay.php` 看到 `{"ok":true,"service":"aurora-share-relay","version":1}` 即正确；如浏览器直接显示源码，请立刻删除该文件并检查主机 PHP 配置）。
4. 若主机禁止 `curl` 会返回 `no-curl`，换平台或开启 curl 扩展。

### C. Cloudflare Worker

1. 登录 <https://dash.cloudflare.com> → **Workers & Pages** → **Create** → **Create Worker** → 起名（如 `aurora-share-relay`）→ 部署。
2. 点 **Edit code**，把 `relay/cloudflare/worker.js` 全部内容粘贴进去 → Deploy。
3. **Settings → Variables and Secrets → Add**：Secret `GH_TOKEN`（同上的 GitHub 令牌）；可选 Secret `RELAY_SECRET`。
4. 记下 `https://aurora-share-relay.<子域>.workers.dev`；浏览器打开看到 `{"ok":true,"service":"aurora-share-relay","version":1}`。
5. 同事在国内的话，请在 Worker → Settings → Domains & Routes 绑定一个自己的域名（如 `share.你的域名.com`），否则 `workers.dev` 可能打不开。

## 接入到网页（只需改一行并部署一次）

把中转地址填到 `js/cloud-share.js` 顶部的常量：

```js
export const SHARE_RELAY_STATIC = 'https://你的中转地址';
```

然后提交并推送到 GitHub（`git add -A && git commit -m "chore: 接入共享短链中转" && git push origin main`）。部署完成后：

- 网页分享弹层的「短链设置（GitHub 令牌）」会自动隐藏，`#shortMeta` 显示「无需任何设置」；
- 任何同事的电脑点「生成短链」直接得到短链；「删除这条云端短链」同样不需要令牌（凭生成时返回的删除密钥，仅在刚生成的那次分享会话里可删）；
- 若把常量留空，网页退回原来的「本机粘贴令牌直连 GitHub」方式，两者互不影响。

## 自检

- 本地逻辑自测（可选，不联网，mock GitHub）：在项目根目录运行 `node relay/selftest.mjs`，覆盖腾讯云函数版与 Cloudflare Worker 版：非法来源 403、坏文档 400、照片白名单过滤、PUT/DELETE 带分支与令牌、错误删除密钥 403、重复删除幂等、GitHub 401 映射 502。
- 在中转的情况下，用浏览器隐私窗口打开 `https://daylightchristmas.github.io/aurora-noel/`（未配置任何令牌），加照片 → 分享 → 点「生成短链」，应出现 `#s=` 短链；再开无痕窗口打开该短链，应能看到完整的纯享页与照片。

## 安全与限制

- 中转里存的是对 `aurora-shares` 的 Contents 读写令牌：请给中转设置 Secret，不要提交到仓库；令牌过期（默认 30 天）后需在中转里换成新的，否则返回 `unauthorized`（网页会提示联系管理员）。
- 中转本身是公开地址：白名单只能拦住浏览器里的其他网站，拦不住直接用 curl 的脚本。被滥用的唯一后果是往 `aurora-shares` 里写垃圾文件（仓库可随时清理 / 换仓），不涉及你的其他 GitHub 权限；如遇到再换一条令牌或加限流。
- 删除密钥 `dk` 只在生成接口的响应里出现，不写进公开的 `s/<id>.json`；所以别人即使读到短链数据也无法通过中转删除该短链。
