# 测试说明（tests/）

本目录有两个基于 Playwright 的验收脚本：

- `e2e.js`：主流程端到端验收，覆盖桌面端、手势、移动端仿真、资源失败降级共 51 项断言，生成 `screenshots/01…25` 截图；
- `pure-view.test.js`：纯享版链接（`mode=view`）专项验收，覆盖编辑者生成链接、客户打开只见树与祝福、编辑入口全部失效等 22 项断言，生成 `screenshots/26…29-pure-*.png`。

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

`e2e.js` 运行约 3–6 分钟、`pure-view.test.js` 约 2–3 分钟（无头软件渲染较慢）。测试会写入 `screenshots/` 截图，并更新 `tests/e2e-last-run.json`（`pure-view.test.js` 只输出到终端与截图）。

## 覆盖范围

| 组 | 内容 |
| --- | --- |
| A 桌面端 1440×900 | 加载/默认配置/开场聚合、拖拽旋转、滚轮缩放、R 重置、按钮散开、空格聚合、面板、主题切换、文字/字体/字号/颜色、长文本自动缩字、数字键切主题、照片上传/持久化/移除、音乐上传/播放/暂停/顶栏切换/持久化、PNG 按钮与 S 键导出、分享链接生成与新会话还原、全部主题截图 |
| B 手势 | 合成 21 点关键点的分类器单测（open / fist / none）、假摄像头 + 本地 MediaPipe 模型加载与检测循环、关闭释放、权限拒绝降级、降级后按钮仍可控制 |
| C 移动端 | 390×844 DPR3 触控仿真：粒子降档与 DPR 封顶、单指旋转、双指缩放、按钮散开、底部抽屉、遮罩、切主题与改字、无横向溢出；360×640 小屏布局 |
| D 资源失败 | 拦截 `three.module.js` 验证错误提示与重试恢复 |
| 纯享链接（`pure-view.test.js`） | 编辑者侧 8 项：纯享链接带 `mode=view` 与 `ph`、长度 ≤ 4.6 万字符、编辑版链接保持原格式、弹层说明；客户侧 14 项：新会话还原主题/祝福/字体/照片、全部编辑 UI 与快捷键失效、强行点击/加类也被拦截、按钮/空格/拖拽互动正常、刷新再还原、不写客户 `localStorage`、移动端布局、0 报错 |

## 未自动化 / 待实机验证

- 真实摄像头前的「张开手掌 / 握拳」动作（脚本只提供合成关键点与假摄像头视频流）；
- Edge 桌面浏览器、iOS / Android 真机浏览器、真实音频出声、真实 GPU 帧率；
- 公网 HTTPS 下的剪贴板写入（本地有 `execCommand` 降级）。

## 测试素材

`fixtures/photo1.jpg`、`fixtures/photo2.jpg`、`fixtures/music.wav` 均为脚本生成的合成素材（雪夜极光小屋、红色礼物盒、4 秒旋律），不含真实人物或第三方版权内容，仅用于本地测试。
