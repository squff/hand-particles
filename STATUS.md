# AI 手势粒子交互系统 — 当前状态报告

> 求助用：以下是项目当前完整技术状态，欢迎指出问题和改进方向。

---

## 一、技术栈

| 层级 | 技术 | 版本 |
|------|------|------|
| 桌面框架 | Electron | 33 |
| 前端框架 | Next.js + React | 14 / 18 |
| 语言 | TypeScript | 5.7 |
| 3D 渲染 | Three.js + React Three Fiber | 0.170 / 8.17 |
| 后处理 | @react-three/postprocessing | 2.16 |
| AI 手部追踪 | MediaPipe Tasks Vision | 0.10.18 |
| 打包 | electron-builder | 25.1 |

---

## 二、粒子系统架构

```
手势识别 (MediaPipe)
    ↓
力场生成 (Force Field)
    ↓
粒子积分 (Velocity Verlet)
    ↓
自定义 Shader 渲染
    ↓
后处理 (Bloom + Vignette)
    ↓
半透明背景擦除 (Trail Effect)
```

### 粒子数量
- **50,000 个粒子**
- 使用 `THREE.BufferGeometry` + `THREE.ShaderMaterial`
- `THREE.Points` 渲染，Additive Blending

### 力场系统
始终活跃的基础力场：
- **Curl Noise 湍流** — 3D Perlin Noise 旋度，scale 0.15，产生烟雾/星云般流动
- **银河轨道旋转** — 切线力，粒子自发环绕
- **Z 轴压缩** — 粒子趋向 XY 平面

手势叠加力场：
- ✊ 握拳 → 粒子飞向爱心形状目标点（弹性力 `k=2`）
- 🖐 张手 → 径向排斥 + 增强 Curl Noise
- ✌️ 剪刀手 → 切线旋转力 + 径向吸引力 + 相机自动旋转
- 🤏 捏合 → 球壳约束（r=3）+ 切线旋转
- ☝️ 食指 → 径向吸引 + 强切线旋转（漩涡）

### 粒子生命周期
- `age` 累加，`life` 随机 3~8 秒
- 死亡后重生到银河旋臂位置
- 颜色基于 `sin(age/life * π)` 呼吸（已关闭，现为固定亮度）

### 银河分布
- 双旋臂结构：`r = sqrt(random()) * 12`, `theta = r * 1.2 + arm * π`
- 旋臂宽度随半径增加：`spread = 0.3 + r * 0.08`

---

## 三、手势识别

- **MediaPipe HandLandmarker** — 21 关节点，单手检测
- 模型本地加载（`/models/hand_landmarker.task`，7.8MB）
- WASM 本地加载（`/wasm/`）
- 检测频率：每 3 帧一次
- 手势判定逻辑：

```typescript
indexUp = lm[8].y < lm[6].y - 0.02
middleUp = lm[12].y < lm[10].y - 0.02
ringUp = lm[16].y < lm[14].y - 0.02
pinkyUp = lm[20].y < lm[18].y - 0.02
pinchDist = dist(lm[4], lm[8]) < 0.06

upCount >= 3 → scatter
isPinch → shield
indexUp && middleUp && !ringUp → rotate
indexUp && !middleUp → vortex
all down → fist
```

- 手势平滑：`smoothGesture += (raw - smoothGesture) * 0.2`

---

## 四、渲染管线

### 自定义 Shader
顶点着色器：
- 接收 `size`、`color` 属性
- 固定 alpha = 0.9
- 点大小 = `size * (250.0 / -mvPosition.z)`

片段着色器：
- 三层辉光：core（`smoothstep 0.25`）+ glow（`exp(-d * 2.2)`）+ halo（`exp(-d * 0.8)`）
- 颜色增强：core 区域 `* 2.0`，halo 区域加蓝紫色偏移

### 爱心形状
- 参数方程：`x = 16sin³(t)`, `y = 13cos(t) - 5cos(2t) - 2cos(3t) - cos(4t)`
- 600 个采样点
- 缩放 0.6
- 握拳时粒子颜色渐变到红色（`lerp * 3 * dt`）

### 后处理
- **Bloom** — intensity 1.5, threshold 0.03, smoothing 0.92, mipmapBlur, radius 0.78
- **Vignette** — offset 0.3, darkness 0.65

### 尾迹
- **TrailEffect** — 半透明深色全屏四边形（opacity 0.2）每帧叠加
- 产生运动模糊拖尾效果

---

## 五、相机系统

- 轨道相机：球坐标 `(theta, phi, distance)`
- `lerp` 缓动：`camera.position += (target - current) * 3 * dt`
- 默认距离 12，FOV 60
- 无手时自动缓慢旋转（`theta += 0.06 * dt`）
- 剪刀手时旋转速度 0.5 rad/s + 手部移动叠加

---

## 六、性能指标

| 指标 | 数值 |
|------|------|
| 粒子数 | 50,000 |
| 每帧计算 | 力场积分 + 生命周期 + 颜色过渡 |
| 检测频率 | 每 3 帧一次 |
| 渲染 | Additive Blending, 无深度写入 |
| 后处理 | Bloom + Vignette |
| 目标帧率 | 60fps |

---

## 七、已知问题

1. **捏合/剪刀手识别不稳定** — MediaPipe 对这两种手势的区分度不够
2. **粒子颜色过渡** — 握拳变红后松手，颜色回切有时延迟
3. **爱心形状** — 粒子飞向目标时有轻微抖动（弹性力振荡）
4. **尾迹效果** — 半透明擦除方式在高帧率下尾迹过短，低帧率下过长
5. **Curl Noise** — 纯 JS 计算 50000 粒子的噪声，有 CPU 瓶颈
6. **相机缓动** — lerp 系数固定，不同帧率下运动感不一致
7. **无音频响应** — 缺少音乐驱动的视觉反馈

---

## 八、项目结构

```
hand-particles/
├── electron/
│   ├── main.js              # Electron 主进程
│   └── preload.js
├── public/
│   ├── models/
│   │   └── hand_landmarker.task   # MediaPipe 模型 (7.8MB)
│   └── wasm/                      # MediaPipe WASM 文件
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx           # 入口 + 状态显示
│   │   └── globals.css
│   ├── components/
│   │   ├── Scene.tsx           # R3F Canvas + 后处理
│   │   ├── ParticleSystem.tsx  # 核心粒子系统 (50000粒子)
│   │   ├── HandTracker.tsx     # MediaPipe 手部追踪
│   │   ├── Effects.tsx         # Bloom + Vignette
│   │   └── TrailEffect.tsx     # 半透明尾迹
│   ├── lib/
│   │   ├── gesture.ts          # 手势识别逻辑
│   │   ├── curlNoise.ts        # 3D Curl Noise
│   │   └── loveShape.ts        # 爱心形状生成
│   └── types/
│       └── shaders.d.ts
├── package.json
├── tsconfig.json
├── next.config.js
└── FEATURES.md
```

---

## 九、希望改进的方向

1. **粒子渲染性能** — 是否应该用 GPU Compute (GPGPU) 替代 CPU 积分？
2. **Ribbon Trails** — 当前的透明擦除尾迹 vs 每粒子历史位置渲染的线条尾迹？
3. **流体感** — Curl Noise 是否足够？是否需要真正的 Navier-Stokes 流体模拟？
4. **手势识别** — 如何让捏合/剪刀手更稳定？是否需要自定义模型微调？
5. **后处理** — 是否需要加 Chromatic Aberration、Film Grain、God Rays？
6. **音频响应** — Web Audio API 分析 bass/mid/treble 驱动粒子的最佳方案？
7. **GPU 粒子** — THREE.GPUComputationRenderer vs TransformFeedback vs Compute Shader？
8. **体积感** — 如何让粒子看起来有深度和体积，而不是平面散点？

---

*当前状态：功能完整 Demo 级，视觉效果中等偏上，距离艺术装置级仍有差距。*
