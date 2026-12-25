# 测试说明（tests/）

本目录有两个基于 Playwright 的验收脚本：

- `e2e.js`：主流程端到端验收，覆盖桌面端、手势、移动端仿真、资源失败降级共 51 项断言，生成 `screenshots/01…25` 截图；
- `pure-view.test.js`：纯享版链接（`mode=view`）专项验收，覆盖编辑者生成链接（含选择内置旋律、默认 Daylight 与旧缓存 May 迁移、超短链接格式与 8,000 字符预算）、客户打开只见树 / 祝福 / 照片 / 左上 LOGO / 右上两个圆形图标钮（音乐静音 + 手势）、内置旋律首次触碰自动播放与静音斜杠、编辑入口全部失效、真实音频输出 RMS 校验、横版透明 logo、照片 360° 前后分布、6 张高细节照片全部写入（7,965 字符）、15 种语言切换（默认英语、lang 参数）、纯享页摄像头手势（假摄像头加载本地模型）与点击照片挂饰放大预览（含本地化提示与关闭），**云端短链 `#s=<id>`**（令牌校验与格式 / 401 / 无写权限、生成时 PUT 到 `daylightchristmas/aurora-shares`、6 张 420px 照片、客户端 raw→jsDelivr→API 降级读取、失效页、一键删除），以及**共享短链中转**（接入后隐藏令牌设置、无令牌生成短链、客户照旧只读一次 raw、凭删除密钥经中转删除、中转上游报错 / 断网提示），还有**同事一键配置链接**（已保存令牌时生成 `#setup=<token>`、同事全新浏览器打开一次自动保存令牌并清理地址栏、随后零配置生成高清短链、伪造链接忽略）等共 **101 项断言**，生成 `screenshots/26…41-pure-*.png`。

> 短链直连 17 项（F 组）用 Playwright 路由拦截 `api.github.com` / `raw.githubusercontent.com` / `cdn.jsdelivr.net` 模拟 GitHub（本地离线可重复、不需要真实令牌）；共享中转 7 项（G 组）用 `context.addInitScript` 注入 `window.AURORA_SHARE_RELAY` 并拦截 `https://relay.aurora.test/relay` 模拟中转（其后仍写入 mock GitHub 供客户读取）；一键配置链接 4 项（H 组）用测试格式令牌（`github_pat_` + 32 字符）与同一套 GitHub mock 验证创建、跨浏览器上下文自动保存、零配置生成短链与非法链接忽略；真实仓库的写入 / 读取 / 删除另做过一次线上实测，见根目录 README 7.5 与 8.16。中转服务本身的校验与转发逻辑（Cloudflare Worker 版、腾讯云函数版）由根目录 `node relay/selftest.mjs` 本地单测（mock GitHub，不联网，无需安装依赖）。

## 运行前提

1. 已安装依赖（仅测试需要，页面运行不需要）：
   ```bash
   cd tests
   npm init -y
   npm install playwright@1.66.1
   npx playwright install chromium
   ```
   > 也可以用本机已缓存的 Chromium，通过环境变量 `CHROME_PATH` 指定可执行文件路径。
2. 在项目根目录启动静态服务器（脚本默认访问 `http://127.0.0.1:8137/index.html`）：
   ```bash
   cd ..
   python -m http.server 8137 --bind 127.0.0.1
   ```
   如端口不同，可用环境变量 `BASE_URL` 覆盖。

## 运行

```bash
# 在 tests 目录（已安装 playwright）：
node e2e.js
# 结果同时打印到终端，并写入 tests/e2e-last-run.json；退出码 0 = 全部通过

# 纯享链接专项（本地服务器或线上地址均可）：
node pure-view.test.js
# 或指定线上地址，并把截图写到别处：
BASE_URL="https://daylightchristmas.github.io/aurora-noel/" OUT_DIR="../screenshots-live" node pure-view.test.js

# 调试单个场景（可省略）：
CHROME_PATH="/path/to/chrome" BASE_URL="http://127.0.0.1:8137/index.html" node e2e.js
```

`e2e.js` 运行约 3–6 分钟、`pure-view.test.js` 本地约 14–16 分钟（含 F 组直连短链 17 项、G 组中转 7 项、H 组一键配置链接 4 项，最近一次完整本地运行 14 分 22 秒），线上（`BASE_URL=https://daylightchristmas.github.io/aurora-noel/index.html`）因线上软件渲染首次初始化 MediaPipe 手势模型约需 3 分钟，全程约 15–18 分钟（最近一次线上完整运行 16 分 08 秒，97/97 通过；新增 C47–C50 后本地为 101/101）。测试会写入 `screenshots/` 截图，并更新 `tests/e2e-last-run.json`；`pure-view.test.js` 可把输出重定向到 `tests/pure-view.last-run.txt` 留档。两套脚本均会创建 Web Audio 播放内置旋律（无头环境静音，只校验状态，不校验实际出声）。

> 手势两项（C40 / C41）的环境说明：无头浏览器用假摄像头，偶发瞬时 `NotAllowedError`，C40 点击后若未见手势开启会再点一次（只重试、不放宽断言）；C41 等待「Starting camera…」变为识别提示时用 300ms 固定间隔轮询、最长 300 秒（不依赖 rAF，避免软件渲染下轮询被拖慢），线上首次约 3 分钟才会出现「No hand detected · Put your hand in frame」。

## 覆盖范围

| 组 | 内容 |
| --- | --- |
| A 桌面端 1440×900 | 加载/默认配置/开场聚合、拖拽旋转、滚轮缩放、R 重置、按钮散开、空格聚合、面板、主题切换、文字/字体/字号/颜色、长文本自动缩字、数字键切主题、照片上传/持久化/移除、音乐上传/播放/暂停/顶栏切换/持久化、PNG 按钮与 S 键导出、分享链接生成与新会话还原、全部主题截图 |
| B 手势 | 合成 21 点关键点的分类器单测（open / fist / none）、假摄像头 + 本地 MediaPipe 模型加载与检测循环、关闭释放、权限拒绝降级、降级后按钮仍可控制 |
| C 移动端 | 390×844 DPR3 触控仿真：粒子降档与 DPR 封顶、单指旋转、双指缩放、按钮散开、底部抽屉、遮罩、切主题与改字、无横向溢出；360×640 小屏布局 |
| D 资源失败 | 拦截 `three.module.js` 验证错误提示与重试恢复 |
| 纯享链接（`pure-view.test.js`） | 编辑者侧 23 项：横版透明 logo（859×226、无底色块）、默认收礼对象 Daylight（眉题 FOR DAYLIGHT）与本机旧默认 May 自动迁移、2 张照片夹角 180° 一前一后、6 张照片相邻 60° 且前后各 3 张、超短链接（只写非默认字段、中文 `*` 紧凑编码、无 `v=1`）带 `mode=view`/`ph`/`bgm=waltz`、整条 ≤ 8,000 字符（2 张 7,988；6 张 7,965），选内置旋律可试听 / 暂停，编辑版链接带 `bgm` 但不带 `mode`/`ph`，弹层注明含内置旋律与 8,000 字符预算且写明照片音乐不同步，6 张高细节照片全部写入（无舍弃）；客户侧 50 项：新会话还原主题/祝福/字体/照片/内置旋律，触碰前不自动出声但右上角音乐圆钮可见，左上 LOGO 与右上音乐/手势圆钮位置（都在祝福上方、不压树、互不重叠），全部编辑 UI 与快捷键失效，强行点击/加类也被拦截，点聚散按钮同时响起音乐（静音斜杠淡出）、点音符静音（斜杠出现）/继续且不影响树的状态，空格/拖拽互动正常，6 张照片全部挂上树且前后各 3 张可见、旋转半圈前后互换，刷新再还原，不写客户 `localStorage`，移动端 390×844 无溢出、LOGO 左上 / 两个圆钮右上 / 底部只剩聚散与语言按钮且不重叠，0 报错；短链 17 项：分享弹层短链区与离线内联版并存、未配令牌不请求并展开设置、格式错误 / 401 / 只有读权限均不保存且提示对应原因、校验通过只写 `localStorage['aurora.share.token']`、PUT 到 `s/&lt;id&gt;.json`（分支 main、base64、Bearer）、云端 JSON 含配置与 6 张 420×420 JPEG、短链 ≤ 70 字符、客户端仅请求 raw 一次即还原且照片预览为 420px、云端文档 XSS 与非法图片地址过滤、raw 失败降级 jsDelivr 再降级 API、404 失效页中英双语且不初始化 3D、DELETE 带 sha/branch、全程无 JS 异常；共享中转 7 项：接入中转后弹层隐藏令牌设置且提示无需任何设置、无令牌生成只 POST 一次（op=share，无 Authorization，text/plain）拿到 10 位 id 与删除密钥 dk、弹层显示 `#s=` 短链与 1 张 420×420 照片、客户新上下文仍只读一次 raw 还原纯享页与默认 Daylight 眉题、删除只 POST 一次（op=delete，带 id 与 dk）、中转上游 502 提示「短链服务返回错误」不留半截短链、中转断网提示「无法连接短链服务」且内联版仍可用、全程无 JS 异常；一键配置链接 4 项：已保存令牌时弹层出现「给同事生成一键配置链接」并生成 `<站点根>/#setup=<token>`（本地 72 字符）且带「只私下发给同事」提醒、同事全新浏览器打开一次后令牌写入 `localStorage['aurora.share.token']` 且地址栏 `#setup=` 被清理并回到干净 `/`（普通编辑页、非纯享、无请求携带令牌）、同事无需输入直接点「生成短链」以 `Authorization: Bearer <令牌>` PUT 云端并得到 `#s=` 短链、伪造 `#setup=not-a-token` 不写 localStorage 且不进入纯享 |

## 未自动化 / 待实机验证

- 真实摄像头前的「张开手掌 / 握拳」动作（脚本只提供合成关键点与假摄像头视频流）；
- Edge 桌面浏览器、iOS / Android 真机浏览器、真实音频出声、真实 GPU 帧率；
- 公网 HTTPS 下的剪贴板写入（本地有 `execCommand` 降级）；
- 共享中转的真实部署环境（腾讯云函数 / 公司 PHP 主机 / Cloudflare Worker 的域名、国内网络连通性、真实令牌经中转写入仓库）——代码与 mock 联调已覆盖；腾讯云 CloudBase 免费体验版实测不支持 HTTP 网关，当前未接入；部署后请按 `relay/README.md` 用隐私窗口实测一次；
- 同事电脑上用真实令牌 + 真实 GitHub 跑一次一键配置链接（自动化用测试格式令牌与 mock GitHub 验证浏览器端全流程）。

## 测试素材

`fixtures/photo1.jpg`…`photo6.jpg`、`fixtures/music.wav` 均为脚本生成的合成素材（雪夜极光小屋、红色礼物盒、4 张高细节抽象纹理、4 秒旋律），不含真实人物或第三方版权内容，仅用于本地测试。`photo3…6` 专门用于模拟高细节真实照片撑爆纯享链接预算的场景（旧逻辑下 6 张只会保留 4 张）。
