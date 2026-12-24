# 极光圣诞树 · Aurora Noel

一棵由 **24,000 颗发光粒子**（移动端 10,000 颗）与流动极光构成的 3D 互动圣诞树。  
张开手掌让星光散成星云，握紧拳头让它重新聚成树；还能写两行祝福、挂上自己的照片、配一首歌，并一键保存成带文字的海报 PNG。

> 独立原创实现（Three.js r160 + MediaPipe HandLandmarker，全部依赖本地托管）。  
> **已部署到 GitHub Pages（2026-12-24，仓库位于 `daylightchristmas` 组织下）：线上访问 <https://daylightchristmas.github.io/aurora-noel/> · 仓库 <https://github.com/daylightchristmas/aurora-noel>（公开）。**

![桌面端 · 冰雪极光主题](screenshots/01-desktop-tree.png)

| 散开成星云 | 粉色梦幻 | 经典鎏金 |
| --- | --- | --- |
| ![散开](screenshots/02-desktop-scattered.png) | ![粉](screenshots/05-desktop-theme-rose.png) | ![金](screenshots/14-desktop-theme-gold.png) |

| 东方新年 | 赛博霓虹 | 手机端 |
| --- | --- | --- |
| ![东方](screenshots/15-desktop-theme-oriental.png) | ![赛博](screenshots/13-desktop-theme-cyber.png) | ![手机](screenshots/18-mobile-tree.png) |

---

## 0. 项目信息（本次需求填写项与默认取值）

| 项目 | 取值 |
| --- | --- |
| 项目名称 | **极光圣诞树 · Aurora Noel**（`Aurora Noel` 为英文标识） |
| 项目目录 | `D:/AI/新建文件夹/素材制作/aurora-tree`（新建的独立工作副本；**没有修改或覆盖工作区里的任何原有文件**） |
| 视觉风格 | **冰雪极光**（默认，青绿 / 冰蓝 / 紫罗兰 / 极光粉）；另附 4 套完整主题：经典鎏金、粉色梦幻、东方新年、赛博霓虹 |
| 收礼对象 | **May**（显示为眉题 `FOR MAY · CHRISTMAS 2026`，面板里可改成任意称呼） |
| 专属祝福 | 第一行：**愿你的每一个冬夜**　第二行：**都有极光落在窗前**（面板里可实时修改） |
| 参考项目 | https://github.com/sciyx/christmas-tree-v17.6-enhanced （仅作功能清单与授权审查参考，未复制代码；见第 10 节） |
| 当前状态 | 本地开发完成，自动化验收 51/51 通过；**未 git init / 未 push / 未发布** |

> 说明：你消息末尾 `@skill` 的两个技能（「3D 粒子互动圣诞树生成与一键部署专家」「手势控制3D粒子圣诞树」）在当前会话中未安装，无法直接调用；我按你给出的需求规格与参考项目完成了独立实现。

---

## 1. 交付清单

| 交付物 | 位置 | 说明 |
| --- | --- | --- |
| 完整项目文件 | `aurora-tree/` | 静态站点，`index.html` 位于根目录，可直接用于 GitHub Pages |
| 本地启动方法 | 本文第 2 节 | Python 静态服务器 / `npx serve` 均可 |
| 功能说明 | 本文第 3、4、5 节 | 含每项需求的实现方式与状态 |
| 测试记录 | 本文第 7 节、`tests/e2e-log.txt`、`tests/e2e-last-run.json` | 51 项自动化断言全部通过；待实机项已单独标注 |
| 测试脚本与素材 | `tests/e2e.js`、`tests/fixtures/`、`tests/README.md` | 可复现验收；素材为脚本生成的合成照片与音频 |
| 验收截图 | `screenshots/01…25-*.png` | 桌面、主题、面板、PNG 导出、分享还原、手势、移动端等 25 张 |
| 已知问题 | 本文第 8 节 | 包含未实机验证的项目 |
| 部署说明 | 本文第 9 节 | GitHub Pages（`main` / root）；**已部署**，含执行记录与后续更新方法 |
| 版权与依赖说明 | `LICENSE`、`THIRD_PARTY_NOTICES.md`、本文第 10–11 节 | Three.js MIT、MediaPipe Apache-2.0；本项目原创部分 MIT |
| 实际访问链接 | <https://daylightchristmas.github.io/aurora-noel/> | 仓库：<https://github.com/daylightchristmas/aurora-noel>（公开，2026-12-24 部署） |

---

## 2. 本地启动

需要进入项目目录后用任意静态服务器访问，**不要直接双击 `index.html`（`file://` 下 ES Module 与摄像头都不可用）**。

```bash
cd "D:/AI/新建文件夹/素材制作/aurora-tree"
python -m http.server 8137 --bind 127.0.0.1
# 浏览器打开 http://127.0.0.1:8137/index.html
```

没有 Python 时也可用 Node：

```bash
npx serve -l 8137 .
# 或 npx http-server -p 8137
```

- 首屏只需约 1.5 MB 本地资源（`index.html` + CSS/JS + 未压缩的 Three.js）；**不请求任何外部 CDN、网络字体或统计脚本**。
- 点击「开启手势控制」时才按需加载 MediaPipe（`vision_bundle.mjs` + WASM + 模型，约 17–26 MB），全部来自 `vendor/mediapipe/`。
- 摄像头要求安全上下文：`http://127.0.0.1` / `http://localhost` 或 `https://` 可用。
- 推荐最新版 Chrome / Edge / Safari 16.4+（需要 WebGL2、ES Module、importmap）。

---

## 3. 功能说明与实现状态

| # | 需求 | 实现方式 | 状态 |
| --- | --- | --- | --- |
| 1 | Three.js 3D 场景 | Three.js r160，`WebGLRenderer` + `EffectComposer`（RenderPass → UnrealBloomPass → OutputPass），ACES 色调映射 | ✅ 已实现并测试 |
| 2 | 粒子组成的圣诞树 | 24,000 粒子（移动端 10,000）：约 56% 沿三股对数螺旋灯带分布 + 树体体积填充 + 金粉高光 + 树干微光；`THREE.Points` + 自定义 GLSL | ✅ 已实现并测试 |
| 3 | 粒子散开与重新聚合 | 顶点着色器按粒子独立延迟在「树形坐标」与「三臂旋涡星云坐标」间缓动，带切向甩出弧线、涡旋、漂浮与呼吸摆动；开场先星云后自动聚成树 | ✅ 已实现并测试 |
| 4 | 桌面端摄像头手势识别 | MediaPipe Tasks Vision 0.10.14 `HandLandmarker`（VIDEO 模式，GPU 失败自动回退 CPU），本地模型，约 22 fps 检测 | ✅ 流程已测试；**真实手掌动作待实机验证** |
| 5 | 张开手掌 → 粒子散开 | 四指伸直判定（拇指容错）；连续 5 帧一致才触发；`open → setScatter(1)` | ⚠️ 分类器单测通过，真实摄像头待实机验证 |
| 6 | 握紧拳头 → 粒子聚合 | 四指弯曲且拇指收拢；`fist → setScatter(0)` | ⚠️ 分类器单测通过，真实摄像头待实机验证 |
| 7 | 鼠标 / 键盘控制 | 拖拽旋转、滚轮缩放；`空格` 聚散、`R` 重置视角、`S` 存图、`H` 隐藏界面、`G` 手势、`1–5` 切主题 | ✅ 已实现并测试 |
| 8 | 手机单指旋转、双指缩放 | Pointer Events + `touch-action:none`；单指拖动改方位角/俯仰角，双指距离比例改缩放；`visualViewport` 变化自适应 | ✅ 已在移动端仿真（CDP 触摸事件）测试；真机待验证 |
| 9 | 自定义两行祝福 | 面板输入框实时更新；`收礼对象` 生成眉题；超长文字自动缩小保持单行 | ✅ 已实现并测试（含 22 字缩字） |
| 10 | 自定义字体、字号、颜色 | 5 套系统字体栈；字号 28–96；取色器 + 6 个预设色；同步影响页面、3D 取景安全区与 PNG 导出 | ✅ 已实现并测试 |
| 11 | 多套主题配色 | 5 套：冰雪极光 / 经典鎏金 / 粉色梦幻 / 东方新年 / 赛博霓虹；同步切换背景、极光、粒子、挂球、灯光、雪、星、泛光、UI 主色 | ✅ 已实现并测试 |
| 12 | 上传照片制作照片装饰 | 最多 6 张；自动居中裁方 → 420px JPEG；生成带金属挂环、挂帽、玻璃高光的圆形挂饰；固定在树体 6 个机位；支持逐张移除 | ✅ 已实现并测试 |
| 13 | 上传背景音乐 | 支持 mp3 / wav / ogg / m4a 等（≤30 MB）；播放/暂停、音量、移除；顶栏音乐键快捷控制；循环播放 | ✅ 已实现并测试（播放状态验证；实际出声待实机） |
| 14 | 保存当前画面为 PNG | 按钮 / `S` 键；读取 WebGL 画布后合入暗角、眉题、两行祝福（按 DOM 实际字体/字号/颜色/位置重绘）、右下角品牌水印；文件名 `aurora-noel-YYYYMMDD-HHmmss.png` | ✅ 已实现并测试（1440×900，约 1.9 MB） |
| 15 | 生成可分享的个性化链接 | URL hash 编码 7 个字段；新会话打开即还原主题、两行祝福、收礼对象、字体、字号、文字颜色；非法值被丢弃 / 钳制 | ✅ 已实现并测试（新会话还原） |

补充：CDN / 资源加载失败提示（本项目无 CDN；已模拟阻断 `three.module.js` 验证错误提示 + 重试恢复）、摄像头权限被拒 / 无摄像头 / 被占用 / 模型加载失败的降级提示，全部已实现并测试。

---

## 4. 视觉设计说明（与参考项目的差异）

没有沿用「现成圣诞树」外观，而是按「冰雪极光」重构了一整套视觉语言：

- **树体结构**：不是实心锥或普通随机点云，而是 **三股等距螺旋灯带**（约 56% 粒子）包裹体积填充粒子，像被风缠绕的极光丝带；树干留了一小簇微光与冰面相连。
- **粒子形态与密度**：桌面 24,000 / 移动 10,000；灯带、填充、金粉三种粒子在尺寸、透明度、闪烁频率上分层；自定义点精灵着色器（核心 + 柔光晕 + 独立闪烁相位）。
- **主色调**：极光主题使用青绿 → 冰蓝 → 冷白的高度渐变，金粉点缀；其余四套主题分别有独立的粒子、极光、挂球、灯光、泛光参数，而不是简单换 UI 色。
- **光照与泛光**：ACES 色调映射 + UnrealBloomPass；挂球使用带清漆层的 `MeshPhysicalMaterial` + RoomEnvironment 环境反射；树顶是带两层光晕的 **四芒星**。
- **背景环境**：相机居中的程序化极光穹顶（三层带竖向光柱的极光帘 + 球面均匀星点）、跟随树根位置的 **冰面极光倒影 / 同心涟漪 / 碎冰纹理**、飘雪粒子与暗角。
- **装饰元素**：42 个（移动 24 个）玻璃挂球随主题变色；照片挂饰有金属挂环、挂帽与玻璃高光，散开时与挂球一起隐去。
- **祝福文字排版**：衬线英文眉题 + 居中两行大字，颜色可调，带同色系辉光与深色底部阴影；字号随视口与文字长度自适应，3D 树会自动为文字让出安全区（相机取景实时重算）。
- **动画节奏**：约 1 秒开场星云 → 聚合为树（粒子逐个延迟，总过程约 3–4 秒）；交互后 2.6 秒恢复缓慢自转；散开时星云缓慢涡旋，聚拢时沿切向甩回。
- **照片清晰度**：照片挂饰放在主场景之外的第二叠加层，在泛光 / 色调映射之后直接绘制，避免被 Bloom 冲白（`screenshots/07-desktop-photo-ornaments.png`）。
- **无意义特效克制**：没有加随机粒子爆炸、镜头抖动、彩带等与主题无关的效果；所有动画都服务于「聚散」这一核心交互。

---

## 5. 交互与快捷键

| 操作 | 效果 |
| --- | --- |
| 鼠标左键拖动 / 单指拖动 | 旋转视角（上下有俯仰限制） |
| 滚轮 / 双指捏合 | 缩放（0.6×–1.8×） |
| 底部主按钮 / `空格` | 切换「散开 ↔ 聚合」 |
| `R` | 重置视角（方位、俯仰、缩放） |
| `S` | 保存 PNG |
| `H` | 隐藏 / 显示全部界面（隐藏后再存图，导出不含文字与水印） |
| `1`–`5` | 切换主题：冰雪极光 / 经典鎏金 / 粉色梦幻 / 东方新年 / 赛博霓虹 |
| `G` / 左下角「开启手势控制」 | 开启 / 关闭摄像头手势；松手后预览卡片显示当前识别状态 |
| `Esc` | 关闭分享弹层 → 关闭面板 → 关闭手势 |
| 顶栏「音乐」 | 无音乐时打开面板定位到音乐区；有音乐时播放 / 暂停 |
| 面板「定制」 | 主题、两行祝福、收礼对象、字体、字号、颜色、照片、音乐、手势、快捷键与说明 |

手势逻辑：张开手掌（四指伸直）→ 维持 5 帧 → 散开；握紧拳头（四指弯曲且拇指收拢）→ 维持 5 帧 → 聚合；手离开画面不会改变当前状态。摄像头被拒绝、未检测到、被占用或模型失败时，会提示原因并保持鼠标 / 键盘 / 触控可用。

---

## 6. 分享链接与隐私

**分享链接携带的字段**（URL hash，`#v=1&theme=…&l1=…&l2=…&to=…&font=…&size=…&color=…`）：

- 主题、第一行祝福、第二行祝福、收礼对象、字体、字号、文字颜色。

**不同步的内容（页面上有多处明确说明）**：

- 照片装饰、背景音乐**只保存在本机浏览器的 IndexedDB**（`aurora-noel-local`），不会上传，**不会随分享链接同步**；对方打开链接时照片与音乐为空，需要重新上传。
- 链接中不包含任何照片、音频、摄像头画面或本机文件路径。
- 主题、文字、字体、字号、颜色与音量偏好保存于本机 `localStorage`（键：`aurora.config`、`aurora.volume`）。

**隐私与安全措施**：

- 页面运行时不发起任何第三方网络请求：本地运行时请求来源仅为 `127.0.0.1`；线上运行时请求主机仅为部署域名（`daylightchristmas.github.io`）。
- 摄像头画面只在浏览器内存中推理，不录制、不上传、不落盘。
- 分享链接字段逐项校验（主题/字体白名单、字号 28–96、颜色 `#RRGGBB`、文本限长 22/18 字），所有文本用 `textContent` 写入 DOM；已用 `<img onerror>` / `<script>` 载荷验证不会执行、仅作为普通文字显示。
- 照片读取后会重新绘制到 canvas 再转 JPEG，不保留原始 EXIF。

---

## 7. 测试记录

**环境**：Windows 11，Chromium 158.0.8127.18（Playwright 1.66.1，无头模式，SwiftShader 软件渲染），本地服务器 `python -m http.server 8137`。  
**运行方式**：`tests/e2e.js`；完整日志见 `tests/e2e-log.txt`，结构化结果见 `tests/e2e-last-run.json`，截图见 `screenshots/`。

### 7.1 自动化结果汇总：**51 / 51 通过，0 失败**

| 组 | 范围 | 断言数 | 结果 |
| --- | --- | --- | --- |
| A | 桌面端主流程（1440×900，DPR 1） | 31 | ✅ 全部通过 |
| B | 手势（分类器单测、假摄像头模型加载、权限拒绝降级） | 7 | ✅ 全部通过 |
| C | 移动端仿真（390×844 DPR3 触控；360×640 小屏） | 11 | ✅ 全部通过 |
| D | 资源加载失败提示与重试恢复 | 2 | ✅ 全部通过 |

### 7.2 关键实测数据

| 项目 | 实测结果 |
| --- | --- |
| 首屏 ready（本地服务器，含编译着色器） | **约 3.6–3.8 秒**（软件渲染环境；其中 WebGL 编译占大部分；网络传输仅约 1.5 MB 本地文件） |
| 桌面粒子 / 雪花 | 24,000 / 900 |
| 移动粒子 / 雪花（`(pointer:coarse)` / 窄屏自动降档） | 10,000 / 450，DPR 上限 1.5 |
| 开场自动聚合 | 成功（等待约 1 秒后目标切为聚合，缓动至树形） |
| 按钮散开（目标 1） | `scatter` 达到 0.90+，截图确认星云形态 |
| 空格 / 按钮聚合 | `scatter < 0.02` 回到树形 |
| 鼠标拖拽 | `theta 0.2609 → -0.8564` |
| 滚轮缩放 | `zoom 1 → 0.6` |
| R 重置 | `theta=0.16, zoom=1, elev=0.10` |
| 22 字长文本（字号 80） | 自动缩到 **61.9978 px**，`scrollWidth 1412 = maxW 1412`，保持单行 |
| 照片挂饰 | 上传 2 张 → 2 个缩略图 + 2 个树上挂饰；刷新后恢复；单张移除成功 |
| 音乐 | 上传 → 播放 → 顶栏暂停 → 顶栏再播放；刷新后恢复为暂停态；`audio.paused` 实测切换正确 |
| PNG 导出 | 按钮与 `S` 键均下载 `aurora-noel-YYYYMMDD-HHmmss.png`，1440×900，约 1985–1989 KB |
| 分享链接（新会话） | 7 个字段全部还原：主题 aurora / 两行祝福 / 收礼对象 阿聪 / 字体 kai / 字号 64 / 颜色 `#ffe2ad`；`photos=0, music=null` |
| 分享还原后的样式 | `#line1` 计算字号 `64px`、颜色 `rgb(255, 226, 173)`、眉题含 `阿聪` |
| 手势分类器单测 | 合成张开关键点 → `open`；握拳关键点 → `fist`；半握 → `none` |
| 假摄像头 + 本地模型 | 预览卡片出现；模型加载成功并持续检测；无手时徽标显示「未检测到手 · 把手放进画面」；关闭后 `gestureOn=false`、卡片隐藏 |
| 权限拒绝 | 明确 toast：「摄像头权限被拒绝或不可用 · 已保留鼠标、键盘、触控控制」；按钮散开仍正常（`scatter 0.818`） |
| 移动端触摸旋转 | `theta 0.282 → -0.1605` |
| 移动端双指张开 | `zoom 1 → 0.6` |
| 移动端底部抽屉 | 390×844 下 `x=8, y≈178, w=374, h≈658`，不超出视口；无横向溢出 |
| 移动端主题 / 文字 | 切到经典鎏金、祝福改为「圣诞快乐，阿聪 / 新年爆单，询盘不断」、字号 46，状态与截图一致 |
| 360×640 小屏 | 标题与按钮均在视口内，无横向滚动 |
| 资源加载失败 | 阻断 `three.module.js` 后显示「3D 引擎加载失败：vendor/three 资源缺失…」+ 重试按钮；恢复后重试成功 ready |
| 无头软件渲染帧率 | 约 4–4.5 fps（SwiftShader，**不代表真实 GPU 性能**，仅用于验证功能与画面） |

### 7.3 补充验证（脚本化抽查）

- 移动端横屏 844×390：布局可用、无横向溢出，面板可打开（截图 `screenshots/25-mobile-landscape.png`）；为矮视口额外把标题缩到 0.7 倍，给树留出空间。
- 分享 hash 注入测试：`<img onerror>` / `<script>` 作为祝福与称呼传入时 `window.__xss === undefined`，DOM 中仅出现转义后的文本；`size=9999` 被钳制为 `96`；非法 `theme` 时整条 hash 被忽略并回退默认值。
- 网络来源检查：整页加载期间请求 origin 仅有 `http://127.0.0.1:8137`。
- 逐张人工检查 25 张截图（桌面主题、面板、照片、导出、分享、手势、移动端、小屏、横屏、失败页）。
- **线上冒烟（2026-12-24 迁移到组织后，真实无头 Chromium 访问 `https://daylightchristmas.github.io/aurora-noel/`）**：首屏 `ready` 约 7.6 s（软件渲染）；`getState()` 返回 `particles=24000, snow=900, theme=aurora`；全部请求主机仅 `daylightchristmas.github.io`，失败请求 0、控制台报错 0；点击「手势」后摄像头画面就绪（640×480）、`vision_bundle.mjs` / `vision_wasm_internal.wasm` / `hand_landmarker.task`（7.8 MB）均经 HTTPS 返回 200，徽标由「正在启动摄像头…」变为「把一只手掌放进画面」（软件渲染下模型初始化约 3 分钟，真实 GPU 设备明显更快）；带 `#v=1&…` 的线上分享链接在新标签页完整还原默认祝福并清除 hash。
- 同一脚本在迁移前的 `mingcung.github.io/aurora-noel/` 上也通过过一轮（首屏约 6.1 s、手势徽标与分享还原一致），迁移后旧地址已 404。

### 7.4 待实机验证（未实际测试，不计入通过）

| 项目 | 原因 | 当前已做到的验证 |
| --- | --- | --- |
| 真实摄像头下「张开手掌散开 / 握拳聚合」 | 本机测试环境是无头浏览器 + 假摄像头画面，没有真实手部视频输入 | 分类器用合成 21 点关键点单测；模型本地加载 + 真实摄像头流（假视频）驱动检测循环；权限拒绝降级；仍建议你在带摄像头的电脑上实测 |
| Edge 桌面浏览器 | 环境只有 Chromium (Chrome for Testing) 内核 | 同为 Chromium 内核，预期一致；未单独运行 |
| iOS Safari / Android 真机 | 仅做移动端仿真（触摸事件、视口、DPR、UA） | 移动端仿真 11 项通过；真机上的安全区、地址栏收起、音频解锁、性能需确认 |
| 真实 GPU 帧率与发热 | 无头环境为软件渲染，帧率不具参考性 | 提供 DPR 上限（桌面 1.8 / 移动 1.5）、移动端粒子降档、低帧率自动降分辨率（最多两档） |
| 背景音乐实际出声 | 无头环境静音 | 播放状态、暂停/恢复、刷新后资源恢复均验证 |
| 分享链接在真实公网 HTTPS 下的剪贴板复制 | 无头环境未授予剪贴板写入权限（有 `execCommand` 降级） | 链接生成、线上域名打开还原已验证；复制按钮需你在真机点一次确认 |

---

## 8. 已知问题与限制

1. **手势需要光线充足、手掌正对镜头（20–30 cm）**；4 指伸直阈值与 5 帧平滑带来约 0.2–0.3 秒延迟；手侧对镜头或手指半屈时可能识别为 `none`（不会误触发）。
2. **照片只保存在当前浏览器 / 当前域名下**；换浏览器、换设备、清理站点数据或使用隐私模式后不会保留；隐私模式下 IndexedDB 或 `toBlob` 可能受限并给出 toast。分享链接不同步照片与音乐是设计选择，已在面板与分享弹层明确说明。
3. **字体依赖系统**：Windows 的楷体、宋体、圆体与 macOS / iOS 的 STKaiti、Songti SC、Yuanti SC 字形不同，不同系统上排版宽度与风格会有差异；无网络字体是有意为之（离线可用、无外部请求）。
4. **PNG 导出为「无按钮海报」**：包含 3D 场景、暗角、眉题、两行祝福与右下角水印；不包含面板、按钮、手势预览等 UI。按 `H` 隐藏界面后再存图，则不绘制文字与水印。高 DPR 设备导出像素更大（文件可能达数 MB），极端低内存设备可能失败并提示。
5. **分享链接只含 7 个字段**；不含照片、音乐、音量、视角、散开状态。收礼对象为空时眉题显示 `MERRY CHRISTMAS · 2026`；某行祝福留空则该行不显示。
6. **照片最多 6 张**，自动裁成正方形并压缩到 420px JPEG；不支持手动拖动位置 / 旋转 / 缩放；删除与重新上传即可。横幅或超宽照片会被裁掉两侧。
7. **摄像头流在页面切到后台时会自动关闭**（节省电量与释放摄像头），回到页面后需重新点击开启；这是有意的隐私 / 资源策略。
8. **低端设备性能**：真实 GPU 帧率尚未实测；已做移动端粒子降档与 DPR 上限。软件渲染环境（如远程桌面、无 GPU 虚拟机）只有约 4 fps，属于环境限制。
9. **音频格式受浏览器解码能力限制**（例如部分浏览器不支持 `.flac` 或特定编码的 `.m4a`）；文件 >30 MB 会被拒绝。首次播放必须由用户点击触发（浏览器自动播放策略）。
10. **必须通过 http(s) 打开**；`file://` 下模块脚本与摄像头不可用。部分旧浏览器不支持 importmap / WebGL2，会在加载层给出明确提示与重新加载按钮。
11. **手机横屏**高度很小，标题与按钮占去较多空间，树会显得较小（已对矮视口缩小标题，仍建议竖屏体验最佳）。
12. 项目**没有后端、账号、云端同步、访问统计或在线留言**；所有数据都在本机。
13. 自动化结果来自无头 Chromium 软件渲染；`tests/`、`screenshots/` 不是运行时所需文件，但默认仍在仓库目录中（部署时可保留，也可按第 9 节排除）。
14. 页面在 `window.__AURORA__` 暴露了调试接口（`getState / setScatter / savePNG / buildShareUrl`），供 `tests/e2e.js` 读取状态；不涉及网络请求，但**现已公开部署，任何访客都可在控制台调用**。介意的话删除 `js/main.js` 中 `window.__AURORA__ = { … }` 整段后推送（测试脚本会随之失效）。

---

## 9. GitHub Pages 部署记录与后续更新

**状态：已部署（2026-12-24，经用户选择 GitHub Pages 后执行）。**

| 项 | 值 |
| --- | --- |
| 线上地址 | <https://daylightchristmas.github.io/aurora-noel/> |
| 仓库 | <https://github.com/daylightchristmas/aurora-noel>（Public，位于 GitHub 组织 `daylightchristmas` 下） |
| 账号 | 个人账号 `mingcung`（经设备码登录授权 GitHub CLI）＋组织 `daylightchristmas`（免费计划，2026-12-24 创建并转入仓库） |
| 旧地址 | `https://mingcung.github.io/aurora-noel/` 迁移后返回 404（GitHub Pages 不自动跳转）；上线前未对外发过，不影响使用 |
| 曾申请的免费子域名 | `daylightchristmas.is-a.dev` 的 PR（is-a.dev/register#67409）因审核需数日、赶不上节前，已关闭，改用组织自带域名 |
| 发布方式 | Deploy from a branch：`main` 分支、`/ (root)` 目录，`.nojekyll` 存在 |
| 仓库内容 | `index.html`、`css/`、`js/`、`vendor/`、`tests/`、README 引用的 7 张截图、`LICENSE`、`THIRD_PARTY_NOTICES.md`、`.nojekyll`（约 24 MB）；其余 18 张截图仍在本机 `screenshots/` |
| 部署后的线上验收 | 见 7.3「线上冒烟」：首屏就绪、0 失败请求、0 控制台报错、手势模型经 HTTPS 加载成功、分享链接在线上域名还原并清除 hash |

后续更新代码（改完后推送 `main` 即自动重新发布，约 1 分钟）：

```bash
cd "D:/AI/新建文件夹/素材制作/aurora-tree"
git add -A
git commit -m "update: 说明本次改动"
git push
```

如需改回手动方式或重新配置：仓库 **Settings → Pages → Build and deployment**，Source 选 **Deploy from a branch**，Branch 选 **`main`** + **`/ (root)`**，Save。

注意：

- GitHub Pages 项目站点位于子路径 `/aurora-noel/`，本项目全部使用相对路径；本地与线上（子路径）均已实测通过。
- 仓库需为 Public（免费账号）或具备 Pages 权限的 Private 仓库；Pages 自带 HTTPS，摄像头权限可正常申请。
- 如果在国内访问 `github.io` 不稳定，可改用腾讯云 COS / 阿里云 OSS / EdgeOne Pages 等静态托管（把 `index.html`、`css/`、`js/`、`vendor/`、`.nojekyll` 上传即可）。
- 仓库保留了 `tests/`（约 340 KB）与 README 引用的 7 张截图（约 10.7 MB），其余 18 张截图通过 `.gitignore` 排除在本机；**不要排除 `vendor/`**。开发期间的 `.tmp_pkg/` 与线上验收用的 `.tmp_pw/` 已删除。
- `LICENSE` 目前对原创代码采用 MIT 许可（版权人写为 “Aurora Noel (original implementation)”）；若你想保留专有版权，改成你的名字或删除 `LICENSE` 后再保持 Private 即可。

---

## 10. 参考项目与授权审查

审查对象：`https://github.com/sciyx/christmas-tree-v17.6-enhanced`（README、LICENSE、上游仓库声明）。

| 审查项 | 结果 |
| --- | --- |
| 参考项目 README | 标题「Grand Luxury Tree v17.6.7 · 视觉增强版」；自述「**不是重写**，而是在上游 `index.html` 上做增量改动」；上游为 `Hwescon/christmas-tree-v17.6`（据称整理自一份飞书文档）；本仓库修改部分采用 MIT |
| 参考项目 LICENSE | MIT，Copyright (c) 2026 sciyx；**明确写着**：*Portions of this software are derived from "christmas-tree-v17.6" by Hwescon … The upstream code remains the property of its original author. This MIT license applies only to the modifications and additions made in this repository, not to the upstream code.* |
| 上游条件 | 上游仓库 `Hwescon/christmas-tree-v17.6` 无 LICENSE 文件（请求返回 404）；README 说明代码来自飞书共享文档，**未见可复制 / 修改 / 再分发的授权** |
| 结论 | 参考项目本身是“MIT 仅覆盖 sciyx 增量、不覆盖上游代码”的混合状态，无法据此获得上游代码的复制与分发授权 |
| 我的处理 | **没有下载、复制、改写或分发参考项目的任何源代码**；没有取用其图片、音频、字体或截图。仅基于其 README 中列出的功能条目（3D 粒子树、手势、照片、音乐、主题、PNG、分享链接）重新设计并独立实现；所有 HTML / CSS / JS / GLSL / UI / 视觉 / 文案均为本项目原创 |
| 可参考的内容 | 功能清单与公开的交互概念属于思想 / 功能层面，不构成代码复制；没有使用参考项目的 `index.html` 或任何代码片段 |

因此本项目的代码版权清晰，不含参考项目代码。若你打算公开部署，本 README 与 `THIRD_PARTY_NOTICES.md` 已保留完整说明。

---

## 11. 第三方依赖与许可

| 组件 | 版本 | 许可 | 位置 | 备注 |
| --- | --- | --- | --- | --- |
| Three.js（含 examples/jsm 后处理与 RoomEnvironment） | 0.160.0（r160） | MIT | `vendor/three/`，全文见 `vendor/three/LICENSE` | 从 npm 包复制所需文件；无任何修改（仅作为 ES Module 直接引用） |
| MediaPipe Tasks Vision | 0.10.14 | Apache-2.0 | `vendor/mediapipe/`，全文见 `vendor/mediapipe/LICENSE` | `vision_bundle.mjs`、WASM 两种（SIMD / 非 SIMD）、`hand_landmarker.task` 模型；仅手势开启时按需加载 |
| 字体 | — | 系统字体 | 无打包 | 不加载网络字体 |
| Playwright | 1.66.1 | Apache-2.0 | 仅本地测试（不入库运行时） | 用于 `tests/e2e.js`，页面运行不依赖 |

- 本项目原创代码（`index.html`、`css/`、`js/`）采用 MIT 许可，见 `LICENSE`。
- 依赖完整性校验值、来源 URL 与使用的具体文件清单见 `THIRD_PARTY_NOTICES.md`。
- 第三方许可全文已随 `vendor/` 一并保留，公开部署时不会丢失。

---

## 12. 目录结构

```text
aurora-tree/
├── index.html                  页面结构、加载层、面板、分享弹层、启动兜底
├── css/style.css               全部界面样式与响应式（桌面 / 平板 / 手机 / 矮视口）
├── js/
│   ├── config.js               5 套主题、字体栈、颜色预设、默认配置、分享编解码与消毒
│   ├── shaders.js              极光穹顶 / 粒子树 / 飘雪 / 冰面倒影 的 GLSL
│   ├── stage.js                Three.js 场景：渲染器、合成器、粒子、挂球、星、照片叠加层、相机与触控
│   ├── gestures.js             MediaPipe 手势控制器与 classifyHand 分类器
│   └── main.js                 应用入口：配置、UI、排版、PNG 导出、IndexedDB、分享、手势衔接
├── vendor/
│   ├── three/                  three.module.js + addons/postprocessing、shaders、environments + LICENSE
│   └── mediapipe/              vision_bundle.mjs、wasm/*、hand_landmarker.task、LICENSE、README
├── screenshots/                25 张验收截图（01 桌面树 … 25 手机横屏）
├── tests/
│   ├── e2e.js                  Playwright 端到端验收脚本（51 项断言）
│   ├── e2e-log.txt             最近一次完整运行日志
│   ├── e2e-last-run.json       最近一次结构化结果
│   ├── fixtures/               测试用合成照片 2 张 + 合成旋律 WAV
│   └── README.md               测试运行方法
├── LICENSE                     原创代码 MIT 许可
├── THIRD_PARTY_NOTICES.md      第三方依赖、版本、来源、校验值与许可
├── .nojekyll                   GitHub Pages 兼容
├── .gitignore                  忽略 .tmp_pkg、tests/node_modules 等
└── README.md                   本文件
```

> `.tmp_pkg/` 是开发期间的临时下载 / 测试依赖目录，交付前已删除，不在上面的结构中。

---

## 13. 后续可选改进

- 照片挂饰支持拖动调整位置 / 大小 / 选择机位；
- 手势灵敏度面板与双手支持（例如双掌推拉缩放）；
- 接入真正的环境音乐（当前只支持上传本地音频）；
- 增加 WebM / 动图录制导出（当前只导出 PNG）；
- 针对真实设备采集帧率并进一步自适应粒子数。

如需我继续做其中任何一项、或确认后帮你部署到 GitHub Pages / 国内静态托管，告诉我即可。
