# 第三方依赖与版权声明（Third-Party Notices）

本项目运行时只使用以下第三方组件，全部已下载到 `vendor/` 目录，**页面运行时不请求任何外部 CDN、字体或统计服务**。

## 1. Three.js r160.0

- 版本：`three@0.160.0`（npm 包，`three.module.js` 内 `REVISION = '160'`）
- 许可：MIT License
- 版权：Copyright © 2010-2023 three.js authors
- 来源：npm registry `three@0.160.0`（https://github.com/mrdoob/three.js）
- 许可全文：`vendor/three/LICENSE`
- 使用的文件：
  - `vendor/three/three.module.js`
  - `vendor/three/addons/postprocessing/`：`EffectComposer.js`、`RenderPass.js`、`ShaderPass.js`、`MaskPass.js`、`Pass.js`、`UnrealBloomPass.js`、`OutputPass.js`
  - `vendor/three/addons/shaders/`：`CopyShader.js`、`LuminosityHighPassShader.js`、`OutputShader.js`
  - `vendor/three/addons/environments/RoomEnvironment.js`
- SHA-256（three.module.js）：`76dea8151bc9352aef3528b4262e249b2604f62543828328db978d060d61a495`

## 2. MediaPipe Tasks Vision 0.10.14（仅手势识别按需加载）

- 包：`@mediapipe/tasks-vision@0.10.14`
- 许可：Apache License 2.0
- 版权：Copyright 2023 Google LLC / Google AI Edge（MediaPipe）
- 来源：npm registry `@mediapipe/tasks-vision@0.10.14`；模型来自 Google 官方托管地址
  `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`
- 许可全文：`vendor/mediapipe/LICENSE`（Apache-2.0）
- 使用的文件：
  - `vendor/mediapipe/vision_bundle.mjs`（SHA-256: `e77f281f9619150d937023c355bae170e9120e3b9e43f1e23a2a7bee07197669`）
  - `vendor/mediapipe/wasm/vision_wasm_internal.js|wasm`、`vision_wasm_nosimd_internal.js|wasm`
  - `vendor/mediapipe/hand_landmarker.task`（SHA-256: `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1`）
  - `vendor/mediapipe/README.md`（包内原始说明）
- 说明：只有用户点击「开启手势控制」后才会按需加载这些文件；摄像头画面只在浏览器本机内存中推理，不上传、不录制。

## 3. 字体与图标

- 不打包、不请求任何网络字体。
- 祝福文字使用设备系统字体栈（宋体 / 楷体 / 微软雅黑 / 苹方 / 圆体等），见 `js/config.js` 的 `FONTS`。
- 界面图标为手写内联 SVG；🔒、✋ 等为系统 Emoji 字体渲染，不随项目分发字体文件。

## 4. 测试依赖（不参与运行时、不需要部署）

- Playwright 1.66.1（Apache-2.0），仅在 `tests/` 中用于本地端到端验收；页面运行不依赖它。
- `tests/fixtures/` 中的示例照片与音频为本项目用脚本生成的合成素材，不含真实人物或第三方版权内容。

## 5. 参考项目关系

- 参考项目：`https://github.com/sciyx/christmas-tree-v17.6-enhanced`（上游：`Hwescon/christmas-tree-v17.6`）。
- 本项目**没有复制、改写或分发任何参考项目的代码**；仅参考了其 README 中的功能清单与授权说明，所有代码、着色器、界面、主题与视觉均为独立原创实现。
- 因此，参考项目的 LICENSE 不适用于本项目，本项目也不受其条款约束。详细审查见 README「参考项目与授权审查」。
