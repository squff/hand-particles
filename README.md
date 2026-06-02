# ✨ AI 手势粒子交互系统

> 用手掌操控万颗星辰，指尖划过之处，光芒随行。

## 技术栈

| 层级 | 技术 |
|------|------|
| 桌面框架 | Electron 33 |
| 前端框架 | Next.js 14 + React 18 |
| 语言 | TypeScript 5.7 |
| 3D 渲染 | Three.js + React Three Fiber |
| 后处理 | @react-three/postprocessing (Bloom + Vignette) |
| AI 手部追踪 | MediaPipe Tasks Vision 0.10 |
| GPU 粒子 | GPUComputationRenderer (65,536 粒子) |
| 打包 | electron-builder (Windows EXE) |

## 手势交互

| 手势 | 功能 |
|------|------|
| ✊ 握拳 | 粒子慢慢汇聚成爱心形状 |
| 🖐 张手 | 粒子向外发散 |
| ✌️ 剪刀手 | 旋转视角 |
| ☝️ 食指 | 粒子漩涡 |
| 鼠标滚轮 | 视角缩放 |

## 核心特性

- **65,536 GPU 粒子** — 所有物理计算在 GPU 执行，CPU 负载极低
- **Curl Noise 湍流** — 粒子自发产生烟雾/星云般流动
- **银河双旋臂分布** — 程序化生成螺旋星系结构
- **爱心形状汇集** — 握拳时粒子缓缓飞向爱心轮廓
- **Ribbon Trails** — 每粒子 8 帧历史拖尾
- **Bloom 后处理** — 蓝紫色调能量发光
- **手势状态机** — 5 帧稳定判定，消除抖动
- **动态捏合识别** — 手掌宽度归一化，远近都能识别

## 快速开始

```bash
# 安装依赖
npm install

# 开发模式
npm run dev

# 打包 Windows EXE
npm run pack
```

## 项目结构

```
src/
├── app/page.tsx           # 入口
├── components/
│   ├── GPUParticles.tsx   # GPU 粒子系统 (65,536 粒子)
│   ├── HandTracker.tsx    # MediaPipe 手部追踪
│   ├── Effects.tsx        # Bloom + Vignette
│   └── Scene.tsx          # R3F Canvas
└── lib/
    ├── gesture.ts         # 手势识别 (状态机)
    ├── gestureConfig.ts   # 手势配置中心
    ├── gpuParticles.ts    # GPU 着色器 + 初始化
    └── loveShape.ts       # 爱心形状生成
```

## License

MIT
