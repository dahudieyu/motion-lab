# 实际文件结构与逐文件职责（V2）

动画项目位于仓库的子目录 `spatial-reconstruction/`；原始任务说明在仓库根目录的 `SPATIAL_RECONSTRUCTION_V1.md` / `SPATIAL_RECONSTRUCTION_V2.md`。以下路径均相对于 `spatial-reconstruction/`，不包含 `node_modules`、`.next` 等生成目录。没有外部静态资源，因此未创建 `public/`。

```text
spatial-reconstruction/
├── .gitignore
├── README.md                              # V2 功能、运行方式、验证记录与已知局限
├── eslint.config.mjs                      # ESLint 9 Flat Config（eslint-config-next 16）
├── next.config.ts                         # reactStrictMode + allowedDevOrigins（内网开发访问）
├── next-env.d.ts                          # Next.js 类型引用（生成文件，不手动编辑）
├── package.json / package-lock.json       # 依赖与脚本；V2 新增 gsap
├── tsconfig.json                          # TypeScript strict + @/* → src/*
├── docs/
│   ├── FILE_STRUCTURE.md                  # 本文件
│   └── DEVELOPMENT.md                     # 中文二次开发指南
└── src/
    ├── app/
    │   ├── globals.css                    # 全局样式入口：引入 theme.css、盒模型、Canvas 触摸行为
    │   ├── icon.svg                       # 本地 SVG 站点图标（避免 favicon 404）
    │   ├── layout.tsx                     # 根布局（服务端）：lang、metadata、viewport
    │   └── page.tsx                       # 首页（服务端）：渲染 <SpatialExperience />
    ├── components/
    │   ├── experience/
    │   │   ├── SpatialExperience.tsx      # 客户端主体验：能力检测、动态加载、加载超时、键盘快捷键、UI 组合
    │   │   └── SceneBoundary.tsx          # React ErrorBoundary：捕获三维渲染 / 动态加载错误并提示重新加载
    │   └── ui/
    │       ├── ExperienceHeader.tsx       # 标题、当前状态、跳过开场、操作说明入口
    │       ├── ModeNavigation.tsx         # 左侧四个主模式按钮（结构观测 / 粒子解析 / 空间扫描 / 几何解构）
    │       ├── MetricsPanel.tsx           # 右侧实时几何参数（真实点数 / 部件数 / 扫描进度 / 扩散度 / 展开度），可折叠
    │       ├── SceneControls.tsx          # 底部次级控制：实体/线框、扩散度、扫描速度 / 重扫 / 暂停、展开度、通用控制
    │       └── HelpPanel.tsx              # 操作说明对话框：焦点管理、遮罩关闭、Esc 关闭
    ├── hooks/
    │   └── useExperience.ts               # React UI 状态与全部操作入口；持有唯一 TransitionController
    ├── scene/
    │   ├── SpatialScene.tsx               # R3F Canvas、背景、雾、灯光、场景组装；挂载时通知控制器开始开场
    │   ├── CameraRig.tsx                  # OrbitControls、解构相机后移让位、GSAP 平滑重置视角
    │   ├── GeometryCore.tsx               # useMemo 创建共享几何数据、自动旋转组、倾斜组与显示层组合
    │   ├── objects/
    │   │   ├── SolidMesh.tsx              # InstancedMesh 实体部件；每帧按 params 计算部件矩阵与透明度
    │   │   ├── PointCloud.tsx             # 单个 Points + ShaderMaterial：表面采样点、扩散、扫描遮罩、幽灵点、深度衰减
    │   │   ├── WireframeMesh.tsx          # 单个 LineSegments + ShaderMaterial：真实棱边、扫描重建、解构边线
    │   │   ├── ScanPlane.tsx              # 局部 X 轴扫描平面：半透明面 + 网格 + 暗铜红边框
    │   │   ├── SpatialGrid.tsx            # 底部网格、坐标轴刻度、刻度圆环与参考显现
    │   │   └── ExplodeGuides.tsx          # 解构定位线：原始位置 → 当前部件位置
    │   ├── geometry/
    │   │   ├── createCoreGeometry.ts      # 36 个结构部件路径 / 变换、统一包围盒、点云与线框数据、computePartMatrix
    │   │   └── samplePoints.ts            # 固定种子 Mulberry32 与按三角面面积采样
    │   └── transitions/
    │       ├── transitionController.ts    # 唯一活动 GSAP 时间轴、模式请求、取消、扫描暂停 / 重扫 / 速度、复位、观察者回调
    │       ├── introTransition.ts         # 约 2.4 秒短开场（参考边界 + 部件聚合）
    │       ├── observeTransition.ts       # 任意模式 → 结构观测重组；跳过开场快捷过渡
    │       ├── particleTransition.ts      # 任意模式 → 粒子解析（实体消隐、扩散、收束）
    │       ├── scanTransition.ts          # 任意模式 → 空间扫描（prepare + 扫描 + 平面淡出）
    │       └── explodeTransition.ts       # 任意模式 → 几何解构（恢复轮廓、展开、定位线、相机后移）
    ├── config/
    │   ├── animation.ts                   # 全部时长、自转速度、扫描速度范围、默认扩散度 / 展开度
    │   └── scene.ts                       # 原创几何、点云、线框、扫描、解构、相机、参考线、材质灯光、颜色、模式文案
    ├── types/
    │   └── spatial.ts                     # SceneMode / TransitionStatus / SceneParams / ExperienceUiState / ControllerSnapshot
    ├── utils/
    │   └── math.ts                        # clamp / clamp01 / lerp / smoothstep / damp / ease 工具
    └── styles/
        ├── theme.css                      # V2 CSS 变量：颜色、字体、栏宽、间距、焦点与动效时长
        └── experience.module.css          # V2 布局、模式面板、参数面板、控制栏、帮助浮层、响应式与减少运动规则
```

## 调用关系

```text
app/page.tsx（服务端）
  └── SpatialExperience（客户端）
        ├── useExperience
        │     └── TransitionController（GSAP 时间轴 + params + observer 回调）
        ├── ExperienceHeader / ModeNavigation / MetricsPanel / SceneControls / HelpPanel
        └── next/dynamic(SpatialScene, { ssr:false })
              ├── SpatialGrid
              ├── GeometryCore
              │     ├── SolidMesh / WireframeMesh / PointCloud / ExplodeGuides / ScanPlane
              │     └── createCoreGeometry + samplePoints（共享几何数据）
              └── CameraRig（OrbitControls + GSAP 相机重置）
```

## 与 V2 建议目录的差异

- 新增 `scene/transitions/introTransition.ts`（短开场独立成文件）、`scene/objects/ExplodeGuides.tsx`（解构定位线独立渲染层）、`components/experience/SceneBoundary.tsx`（错误边界）；`SpatialScene` 从建议的 `scene/` 根目录直接放置。
- 未单独创建 `scene/materials/`：点云 / 线框的 GLSL 着色器字符串内联在各自对象组件内，规模不足以拆成独立材质模块；实体与线框共用 `config/scene.ts` 材质参数。
- 未创建 `public/`：没有外部图片、字体或模型资源；站点图标使用 `src/app/icon.svg`。
- 整个项目位于仓库的 `spatial-reconstruction/` 子目录，所有 npm 命令需在该目录执行。
- V1 的动画播放器实现（`components/spatial`、`hooks/usePlayback`、`utils/timeline` 等）已被 V2 交互实现替换并删除，不再保留重复代码。
