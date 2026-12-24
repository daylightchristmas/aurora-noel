# 测试说明（tests/）

本目录有两个基于 Playwright 的验收脚本：

- `e2e.js`：主流程端到端验收，覆盖桌面端、手势、移动端仿真、资源失败降级共 51 项断言，生成 `screenshots/01…25` 截图；
- `pure-view.test.js`：纯享版链接（`mode=view`）专项验收，覆盖编辑者生成链接（含选择内置旋律）、客户打开只见树、祝福与照片、内置旋律首次触碰自动播放 / 右下角音符开关、编辑入口全部失效、真实音频输出 RMS 校验、横版透明 logo、照片 360° 前后分布、6 张高细节照片全部写入（45,445 字符）、品牌与 6 语言切换（默认英语、lang 参数）等 53 项断言，生成 `screenshots/26…35-pure-*.png`。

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

`e2e.js` 运行约 3–6 分钟、`pure-view.test.js` 约 2–3 分钟（无头软件渲染较慢）。测试会写入 `screenshots/` 截图，并更新 `tests/e2e-last-run.json`；`pure-view.test.js` 可把输出重定向到 `tests/pure-view.last-run.txt` 留档。两套脚本均会创建 Web Audio 播放内置旋律（无头环境静音，只校验状态，不校验实际出声）。

## 覆盖范围

| 组 | 内容 |
| --- | --- |
| A 桌面端 1440×900 | 加载/默认配置/开场聚合、拖拽旋转、滚轮缩放、R 重置、按钮散开、空格聚合、面板、主题切换、文字/字体/字号/颜色、长文本自动缩字、数字键切主题、照片上传/持久化/移除、音乐上传/播放/暂停/顶栏切换/持久化、PNG 按钮与 S 键导出、分享链接生成与新会话还原、全部主题截图 |
| B 手势 | 合成 21 点关键点的分类器单测（open / fist / none）、假摄像头 + 本地 MediaPipe 模型加载与检测循环、关闭释放、权限拒绝降级、降级后按钮仍可控制 |
| C 移动端 | 390×844 DPR3 触控仿真：粒子降档与 DPR 封顶、单指旋转、双指缩放、按钮散开、底部抽屉、遮罩、切主题与改字、无横向溢出；360×640 小屏布局 |
| D 资源失败 | 拦截 `three.module.js` 验证错误提示与重试恢复 |
| 纯享链接（`pure-view.test.js`） | 编辑者侧 21 项：横版透明 logo（859×226、无底色块）、2 张照片夹角 180° 一前一后、6 张照片相邻 60° 且前后各 3 张、纯享链接带 `mode=view`、`ph`、`bgm=waltz`、长度 ≤ 4.6 万字符，选内置旋律可试听 / 暂停，编辑版链接带 `bgm` 但不带 `mode`/`ph`，弹层注明含内置旋律且写明照片音乐不同步，6 张高细节照片全部写入（45,445 字符、无舍弃）；客户侧 32 项：新会话还原主题/祝福/字体/照片/内置旋律，触碰前不自动出声但音符按钮可见，全部编辑 UI 与快捷键失效，强行点击/加类也被拦截，点聚散按钮同时响起音乐、右下角音符可暂停/继续且不影响树的状态，空格/拖拽互动正常，6 张照片全部挂上树且前后各 3 张可见、旋转半圈前后互换，刷新再还原，不写客户 `localStorage`，移动端无溢出且音符不与聚散按钮重叠，0 报错 |

## 未自动化 / 待实机验证

- 真实摄像头前的「张开手掌 / 握拳」动作（脚本只提供合成关键点与假摄像头视频流）；
- Edge 桌面浏览器、iOS / Android 真机浏览器、真实音频出声、真实 GPU 帧率；
- 公网 HTTPS 下的剪贴板写入（本地有 `execCommand` 降级）。

## 测试素材

`fixtures/photo1.jpg`…`photo6.jpg`、`fixtures/music.wav` 均为脚本生成的合成素材（雪夜极光小屋、红色礼物盒、4 张高细节抽象纹理、4 秒旋律），不含真实人物或第三方版权内容，仅用于本地测试。`photo3…6` 专门用于模拟高细节真实照片撑爆纯享链接预算的场景（旧逻辑下 6 张只会保留 4 张）。
