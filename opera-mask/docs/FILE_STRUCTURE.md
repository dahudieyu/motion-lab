# 文件结构

```
opera-mask/
├── package.json                  # 依赖与 dev / build / start / lint / typecheck 脚本
├── package-lock.json
├── next.config.ts                # Next 配置：reactStrictMode、allowedDevOrigins
├── tsconfig.json                 # TS 严格模式、@/* 路径别名
├── eslint.config.mjs             # ESLint（next core-web-vitals + TS）
├── next-env.d.ts
├── .gitignore
├── README.md
├── docs/
│   ├── DEVELOPMENT.md            # 开发、动画控制流程、场景构成与验证记录
│   └── FILE_STRUCTURE.md         # 本文件
└── src/
    ├── app/
    │   ├── layout.tsx            # 根布局：lang=zh-CN、metadata、viewport、globals.css
    │   ├── page.tsx              # 首页：渲染 <MaskExperience />
    │   ├── globals.css           # 引入 theme.css、盒模型、body 基础样式、button/canvas 规则
    │   └── icon.svg              # 原创戏曲面具图标（墨底、朱红脸、金线）
    ├── components/
    │   ├── experience/
    │   │   ├── MaskExperience.tsx # 客户端主入口：能力检测、动态加载、UI 组装、键盘、状态注入
    │   │   └── SceneBoundary.tsx  # 三维场景错误边界（含重载按钮）
    │   └── ui/
    │       ├── MaskHeader.tsx     # 顶部：印章、标题、副标题、状态、跳过入戏 / 题记
    │       ├── PersonaRail.tsx    # 选相栏：四面脸谱按钮，aria-pressed 与换相提示点
    │       ├── InfoPanel.tsx      # 题签：编号、代号、名称、题词、纹样、色谱、变脸提示
    │       ├── MaskControls.tsx   # 底部：变脸、描金、巡演、自转、重置视角
    │       └── AboutPanel.tsx     # 题记浮层：主题说明、四面介绍、操作与快捷键
    ├── config/
    │   ├── masks.ts              # MASK_ORDER / MASK_META / MASK_LIST / getNextMaskId
    │   ├── scene.ts              # 几何、相机、控制、光环、粒子、贴图、渲染器与基础色
    │   └── animation.ts          # 开场 / 变脸 / 描金 / 巡演 / 自转 / 相机复位时长
    ├── hooks/
    │   └── useMaskExperience.ts  # UI 状态 + controller 生命周期 + 巡演定时器 + 操作回调
    ├── scene/
    │   ├── MaskScene.tsx         # Canvas、灯光、组件编排；挂载触发 startIntro
    │   ├── MaskCore.tsx          # 面具主体：正面/背壳/侧壁、材质、包边、描金线、光晕、冲击环
    │   ├── Ornaments.tsx         # 月轮光环、刻度、底部细环、两侧珠串与立体丝绦
    │   ├── Particles.tsx         # 环境浮尘与变脸爆发粒子的 Shader Points
    │   ├── CameraRig.tsx         # OrbitControls 与 GSAP 视角复位
    │   ├── SceneEnvironment.tsx  # 通过 primitive attach 挂载程序化环境贴图
    │   ├── maskTextures.ts       # 四面脸谱、镂空眼擦除、光晕、环境贴图绘制与创建
    │   ├── geometry/
    │   │   └── maskShape.ts      # 无折叠脸型映射、浮雕曲面、背壳/侧壁/金边/描金线几何
    │   └── transitions/
    │       └── maskController.ts # MaskTransitionController：GSAP 时间轴与 params
    ├── styles/
    │   ├── theme.css             # 主题变量（颜色、字体、动效、焦点环）
    │   └── experience.module.css # 布局、面板、按钮、题记、动画、响应式与减少动态
    ├── types/
    │   └── mask.ts               # MaskId、MaskPhase、MaskSceneParams、MaskObserver、MaskUiState、MaskMeta
    └── utils/
        └── math.ts               # clamp、clamp01、lerp、smoothstep、createSeededRandom
```

## 修改指引

| 想做的改动 | 主要文件 |
| --- | --- |
| 新增 / 调整一面脸谱的文案、色谱、3D 配色 | `src/config/masks.ts` |
| 改变脸谱脸上的纹样 | `src/scene/maskTextures.ts` 对应 `paint*` 函数 |
| 改变面具脸型、鼻子、眉弓、轮廓 | `src/scene/geometry/maskShape.ts` |
| 调整变脸节奏、旋转圈数、粒子爆发 | `src/scene/transitions/maskController.ts`、`src/config/animation.ts` |
| 调整相机视角 / 限制 / 移动端拉远 | `src/config/scene.ts`、`src/scene/CameraRig.tsx` |
| 调整光环、刻度、珠串 | `src/scene/Ornaments.tsx` |
| 调整粒子数量 / 形态 | `src/scene/Particles.tsx`、`src/config/scene.ts` |
| 调整布局、移动端断点、配色视觉 | `src/styles/experience.module.css`、`src/styles/theme.css` |
| 增加按钮 / 快捷键 | `src/components/ui/MaskControls.tsx`、`src/hooks/useMaskExperience.ts`、`src/components/experience/MaskExperience.tsx` |
