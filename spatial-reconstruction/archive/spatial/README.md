# motion-lab · Morph Lab · 机械虹膜 V3

一个可操作的实时三维交互艺术网站：对一个原创的「三层机械虹膜」进行结构观测、粒子解析、空间扫描与几何解构。

在实体观测中，瞳孔随鼠标移动，快速划过可让光圈收缩。选择「连续演示」可以循环浏览四章。手动选择模式或使用底部控制即可退出演示。

## 已实现功能

### 四个主模式（左侧交互指令，快捷键 1–4）

| 模式 | 目标状态 | 过渡动画 | 稳定后的操作 |
| --- | --- | --- | --- |
| 结构观测 / OBSERVE | 完整实体几何（或线框） | 部件回到原位、点云收拢、扫描 / 定位辅助淡出、材质显现 | 旋转缩放、实体 / 线框 0.55 秒交叉切换 |
| 粒子解析 / PARTICLES | 表面采样点云（18000 点，移动端 8500） | 实体消隐，粒子沿法线扩散并收束 | 拖动「点云扩散度」滑杆实时改变真实粒子位置 |
| 空间扫描 / SCAN | 已扫描重建的可视化几何 | 0.5 秒整理参考物体 + 扫描平面展开，平面沿模型局部 X 轴移动，前沿白色高亮 | 拖动扫描速度、暂停 / 继续、重扫 |
| 几何解构 / EXPLODE | 分离的 48 片叶片 + 定位线 | 按空间顺序错峰展开，相机适度后移容纳阵列 | 拖动「部件展开度」滑杆实时改变真实部件位置 |

### 次级控制与交互

- **首次短入场约 2.4 秒**：空间参考出现 → 部件有序聚合 → 稳定到结构观测；可点击「跳过开场」或直接选择模式打断。
- **扫描控制**：扫描中暂停会冻结前沿、显现区域与进度数值；继续后从同一进度恢复；重扫取消上一轮并从起点重新开始；速度 ×0.5–×2.0 可即时生效。
- **相机**：鼠标 / 触屏拖动旋转、滚轮 / 双指缩放；「重置视角」0.8 秒平滑回到默认机位（不改变当前形态）；解构相机后移在用户拖动时自动让位。
- **自动旋转**：随时开关；停止时保持当前角度，不跳回默认角度。
- **复位 / RESET**：取消当前过渡或扫描，不刷新页面，恢复默认模式参数、完整实体观测与默认相机。
- **操作说明**：抽屉式说明，支持焦点管理、点击遮罩关闭与 `Esc` 关闭。
- **快捷键**：`1`–`4` 切换模式、`R` 复位、`Esc` 关闭说明；输入控件编辑时不误触发。
- **状态与进度同步**：扫描进度约每 70ms 节流同步到 React UI；扫描结束时强制对齐 100%，不出现 UI 与三维不一致。
- **其他**：参数面板可折叠；移动端重排为视口 + 2×2 模式按钮 + 控制栏 + 可折叠参数；支持 `prefers-reduced-motion`；WebGL 不可用、加载超时与渲染错误均有友好提示。

> 页面展示的是虚拟程序几何的可视化过程，不代表获取真实物理扫描数据。未使用外部图片、收费字体、远程模型或游戏素材。

## 技术栈

| 技术 | 版本（安装后） | 职责 |
| --- | --- | --- |
| Next.js / App Router | 16.5.2 | 应用结构、入口与布局 |
| React + TypeScript | 19.3.1 / 5.9.3 | UI、状态与组件通信 |
| Three.js | 0.187.0 | 几何、材质、InstancedMesh、点云与空间变换 |
| @react-three/fiber | 9.8.2 | Canvas 与三维生命周期 / useFrame |
| @react-three/drei | 10.7.9 | OrbitControls |
| GSAP | 3.15.1 | 唯一过渡时间轴、取消旧动画、扫描暂停 / 速度 |
| GLSL Shader | 内联在对象组件中 | 扫描显隐、前沿高亮、点云深度衰减、幽灵点 |
| CSS Modules + CSS 变量 | 原生 | 主题、布局与 UI 转场 |

没有引入 Tailwind、Redux / Zustand、UI 组件库、后端或数据库。

## 启动方式

项目位于仓库的 `spatial-reconstruction/` 子目录，以下命令都在该目录执行。环境要求 Node.js ≥ 20.9（验证环境 Node.js 26.13.1 + npm 11.20.0）。

```bash
cd spatial-reconstruction

npm install
npm run dev          # http://localhost:3000
# 局域网设备也可用终端打印的 Network 地址（next.config.ts 的 allowedDevOrigins 已放行常见内网网段）

npm run typecheck    # tsc --noEmit
npm run lint         # eslint .（Next.js 16 使用 ESLint CLI，没有 next lint）
npm run build        # 生产构建
npm start            # 生产服务，可加 -- -p 3100
```

## 目录速览

```text
spatial-reconstruction/
├── src/
│   ├── app/                         # layout.tsx / page.tsx / globals.css / icon.svg
│   ├── components/
│   │   ├── experience/              # SpatialExperience.tsx / SceneBoundary.tsx
│   │   └── ui/                      # ExperienceHeader / ModeNavigation / MetricsPanel /
│   │                                # SceneControls / HelpPanel
│   ├── hooks/useExperience.ts       # React UI 状态与操作入口
│   ├── scene/
│   │   ├── SpatialScene.tsx         # Canvas 与场景组装
│   │   ├── CameraRig.tsx            # OrbitControls、解构相机后移、平滑重置视角
│   │   ├── GeometryCore.tsx         # 共享几何缓存 + 自转组 + 显示层组合
│   │   ├── objects/                 # SolidMesh / PointCloud / WireframeMesh / ScanPlane /
│   │   │                            # SpatialGrid / ExplodeGuides
│   │   ├── geometry/                # createCoreGeometry / samplePoints
│   │   └── transitions/             # transitionController / intro / observe / particle /
│   │                                # scan / explode
│   ├── config/                      # animation.ts / scene.ts
│   ├── types/spatial.ts             # 模式、状态、场景参数类型
│   ├── utils/math.ts                # 纯数学工具
│   └── styles/                      # theme.css / experience.module.css
├── docs/
│   ├── FILE_STRUCTURE.md            # 实际文件树与逐文件职责
│   └── DEVELOPMENT.md               # 中文二次开发指南（含新增模式教程）
├── next.config.ts                   # reactStrictMode + allowedDevOrigins
├── package.json / tsconfig.json / eslint.config.mjs / .gitignore
```

## 常用参数入口

| 想调整 | 修改位置 |
| --- | --- |
| 各过渡时长、扫描时长 / 速度范围、自转速度、默认扩散度 / 展开度 | `src/config/animation.ts` |
| 部件数量、环形半径、截面尺寸、扭转圈数、倒角 | `src/config/scene.ts` → `geometry` |
| 点云数量 / 固定种子 / 点大小 / 散开距离 / 前沿宽度 | `src/config/scene.ts` → `pointCloud` |
| 解构距离、错峰比例、开场偏移、附加旋转角度 | `src/config/scene.ts` → `explode` |
| 扫描面网格 / 边距 / 透明度 / 幽灵点 | `src/config/scene.ts` → `scan` |
| 相机初始位置、移动端拉远、解构后移、缩放范围 | `src/config/scene.ts` → `camera` / `controls` |
| 实体材质与灯光 | `src/config/scene.ts` → `solid` |
| 主题色 / 字体 / 栏宽 / 动效时长 | `src/styles/theme.css` |
| 布局、按钮、浮层、响应式与减少运动规则 | `src/styles/experience.module.css` |

更多替换模型、改色与新增模式 / 阶段的完整步骤见 `docs/DEVELOPMENT.md`。

## 架构要点

- **统一状态源**：`TransitionController` 持有唯一活动 GSAP 时间轴与实时参数 `params`；`useExperience` 维护 React UI 状态，通过回调接收模式 / 状态 / 扫描进度。
- **可中断过渡**：每次有效 `requestMode` 递增 `transitionId`、终止旧时间轴，并从 `params` 当前实际值创建新时间轴；旧完成回调因 id 不匹配自动失效。
- **属性单一写入者**：GSAP 只修改 `params`；点云 / 实体 / 线框每帧根据 `params` 派生变换；自动旋转是独立 `useFrame` 节点；相机仅由 OrbitControls、解构距离混合和重置 tween 协调。
- **共享几何源**：48 片弧形快门叶片由同一参数曲面分三层环形排布；点云按三角面面积从同一部件几何采样，线框取同一曲面上的五条纵向曲线，扫描 / 解构 / 定位线都读取同一份 `CoreGeometryData`。
- **局部坐标扫描**：扫描平面、点云、线框、定位线都位于同一倾斜旋转局部坐标组内，扫描沿模型局部 X 轴进行；着色器按归一化局部 X 坐标控制显隐与前沿。
- **性能**：实体使用 InstancedMesh（1 draw call），点云使用单个 Points + ShaderMaterial，线框使用单个 LineSegments；生成与采样只执行一次；像素比上限 2；移动端点数 8500。

## 设计参考

- [Flora Morph](https://github.com/YANGYOUHENG1/flora-morph) 的程序化结构与形变
- [laiyin-video](https://github.com/tmc5csxr9m-cpu/laiyin-video) 的分镜与装配节奏
- [rhine-lab-art](https://github.com/reverieach/rhine-lab-art) 的暗色场景与粒子交互

## V2 历史验证记录

本次完成时实际执行并通过：

- `npm run typecheck`（`tsc --noEmit`）：无类型错误。
- `npm run lint`（ESLint 9 + `eslint-config-next` 16）：无错误与警告。
- `npm run build`：生产构建成功，首页静态预渲染。
- 生产服务 + 无头 Edge（真实 WebGL / SwiftShader）自动化交互验证（无控制台错误、无未捕获异常）：
  - 开场约 2.4 秒后进入稳定的结构观测；跳过开场按钮存在。
  - 结构观测 → 线框 → 实体交叉切换正常（指标同步显示 WIREFRAME / SOLID）。
  - 粒子解析：显示 6000 采样点；扩散度滑块从 32% 改为 85% 后指标与真实点云同步。
  - 空间扫描：暂停后连续两次读取进度均为 47%（冻结），继续后到 71%；速度改为 ×2 后完成到 100%；重扫后进度回到低值并再次完成到 100%。
  - 快速打断：粒子过渡中点击扫描、再点击解构，最终稳定在几何解构（EXPLODE），无旧回调覆盖。
  - 解构展开度滑块从 72% 调到 35% 生效；返回结构观测正常。
  - 操作说明打开 / `Esc` 关闭焦点与对话框状态正常；快捷键 `2` 切换粒子解析、`R` 复位并恢复默认参数 32%。
  - 过渡中点击复位，最终回到结构观测完整实体。
  - 自动旋转开关、重置视角、参数面板折叠 / 展开均正常。
  - `prefers-reduced-motion: reduce`：直接稳定在结构观测、停止默认自转、跳过开场。
  - 移动端 390×844：`scrollWidth = 390`，无横向滚动；减少运动与正常模式扫描均可用。
  - 本机通过 `http://10.132.167.133` 局域网地址访问开发服务器正常（`allowedDevOrigins` 生效）。

未验证 / 已知局限：

- 未在真实集成显卡或低端手机上测量帧率；性能结论仅基于架构与无头环境测试，需在目标设备实测。
- 未在真实触摸屏设备上人工验证拖动 / 双指缩放（依赖 OrbitControls 默认手势）。
- WebGL 不可用、12 秒加载超时与 ErrorBoundary 异常界面通过代码与正常路径验证，未在真实故障环境中强制触发。
- 解构时“用户拖动相机让位”通过 OrbitControls 事件监听实现，未在真实鼠标拖动下做逐帧录制验证。
- V2 范围外功能（音效、多页面、后端、模型上传、视频导出）未实现。
