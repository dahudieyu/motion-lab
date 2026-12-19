# 二次开发指南（V2 · 面向 Next.js 初学者）

这份文档解释 V2 交互式三维空间重构实验的加载流程、客户端 / 服务端边界、统一状态与 GSAP 过渡关系，以及如何只改配置或安全地扩展功能。所有路径相对于 `spatial-reconstruction/`；运行命令前先 `cd spatial-reconstruction`。

---

## 1. 从启动到画面出现的加载流程

```text
app/layout.tsx（服务端）
  设置 <html lang>、标题、viewport，引入 globals.css（内部 @import theme.css）。
        │
        ▼
app/page.tsx（服务端）
  只返回 <SpatialExperience />，不写三维逻辑。
        │
        ▼
components/experience/SpatialExperience.tsx（客户端，"use client"）
  1. 用 useSyncExternalStore 检测 prefers-reduced-motion，传给 useExperience(reducedMotion)。
  2. useExperience 懒初始化唯一的 TransitionController，并维护 React UI 状态。
  3. 检测 WebGL 与移动端视口；WebGL 不可用显示提示；12 秒未就绪显示超时排查提示。
  4. 用 next/dynamic(..., { ssr:false }) 在浏览器加载 SpatialScene（scene/SpatialScene.tsx）。
  5. 组合 Header、ModeNavigation、SpatialScene、MetricsPanel、SceneControls、HelpPanel。
  6. 注册键盘快捷键：1–4 切换模式、R 复位、Esc 关闭说明（输入控件聚焦时不触发）。
        │
        ▼
scene/SpatialScene.tsx（客户端，由 dynamic 加载）
  - <Canvas flat>：背景色、雾、环境光 + 半球光 + 主 / 补方向光。
  - <SpatialGrid>：底部网格 / 坐标轴 / 刻度圆环。
  - <GeometryCore>：useMemo 创建 CoreGeometryData（部件几何、点云、线框），
    组合 SolidMesh / WireframeMesh / PointCloud / ExplodeGuides / ScanPlane，并驱动自动旋转。
  - <CameraRig>：OrbitControls、解构相机后移、GSAP 重置视角。
  - useEffect 挂载时调用 controller.attachScene() 开始 2.4 秒短开场；卸载时 detachScene()。
        │
        ▼
每帧渲染（R3F useFrame）
  各三维组件读取 controller.params（由 GSAP 修改的普通对象），
  派生部件矩阵 / 点云位置 / 线框顶点 / 材质透明度 / uniform 并绘制。
  自动旋转只写 GeometryCore 自己的 rotation，不修改 params。
```

### 状态与 GSAP 时间轴的关系

- `TransitionController` 是唯一写入 GSAP 时间轴的地方；`params: SceneParams` 是唯一被 GSAP 动画的三维参数对象。
- 用户点击模式 → `useExperience.requestMode` → `controller.requestMode(mode)`：
  1. 若正在进入同一模式则忽略；若与当前稳定模式相同也忽略。
  2. 杀掉旧时间轴（`cancelCurrent`），`transitionId` 递增，更新 `targetMode` / `status` 并通知 UI。
  3. 对应 `transitions/*Transition.ts` 从 `params` 当前值创建新的 `gsap.timeline()`，不同属性在不同时间点补间。
  4. 时间轴 `onComplete` 先检查 `animation` 与 `transitionId` 仍然匹配，才提交稳定 `activeMode` 并通知 UI。
- 扫描时间轴额外保存 `scanTimeline` 引用：暂停 / 继续直接 `pause()/play()` 同一条时间轴；速度滑杆设置 `timeScale`；重扫杀掉旧时间轴并重新构建。
- `useExperience` 的 React 状态只用于显示（模式、状态、扫描进度、滑杆值、面板开关），高频扫描进度由控制器按约 70ms 节流回调更新，完成时强制精确到 100%。

### 为什么不会属性争夺？

- 点云位置、Solid 实例矩阵、线框顶点、扫描平面位置都只在 `useFrame` 中根据 `params` 计算，不直接注册 GSAP。
- 自动旋转只写 `GeometryCore` 内部旋转组；相机后移只写相机距离；GSAP 相机重置时临时关闭 OrbitControls，结束后恢复。
- 旧过渡被 `kill()` 后不再写入 `params`；完成回调还受 `transitionId` 防护。

---

## 2. 服务端与客户端边界

| 文件 | 运行位置 | 说明 |
| --- | --- | --- |
| `app/layout.tsx`、`app/page.tsx` | 服务端 | 只做页面元数据与组件组装 |
| `components/experience/SpatialExperience.tsx` | 客户端 | 浏览器能力检测、Hooks、dynamic `ssr:false`、键盘监听 |
| `components/ui/*` | 客户端（随父） | 接收状态 props；不要在模块顶层访问 `window` |
| `hooks/useExperience.ts` | 客户端 | React 状态与控制器桥接 |
| `scene/**` | 仅浏览器 | Three.js / Canvas / useFrame；由 dynamic 保证不参与 SSR |
| `config/*`、`types/*`、`utils/math.ts` | 两端通用 | 纯常量、类型、纯数学函数 |
| `scene/geometry/*`、`scene/transitions/*` | 仅运行时被场景使用 | 不访问 DOM；几何与 GSAP 逻辑在浏览器执行 |

要点：需要 `window` / `matchMedia` / `document` 的检测都放在 `useSyncExternalStore` 的 subscribe / getSnapshot 或 `useEffect` 中；`getServerSnapshot` 返回安全默认值（false / null），避免水合差异。

---

## 3. 只改配置就能完成的调整

### 3.1 时长、速度与默认值（`src/config/animation.ts`）

```ts
export const ANIMATION_CONFIG = {
  introDuration: 2.4,          // 短开场总时长（秒）
  introSkipDuration: 0.35,     // 跳过开场的快速过渡
  observeDuration: 1.4,        // 任意模式 → 结构观测
  particleDuration: 1.6,       // 实体 → 点云
  scanPrepareDuration: 0.5,    // 进入扫描前整理
  scanDuration: 2.2,           // 标准速度下一轮扫描（再除以速度倍率）
  scanRescanPrepareDuration: 0.3,
  scanPlaneFadeOut: 0.25,      // 扫描完成平面淡出
  explodeDuration: 1.8,        // 任意模式 → 几何解构
  cameraResetDuration: 0.8,    // 重置视角
  wireframeDuration: 0.55,     // 实体 / 线框交叉切换
  uiTransitionDuration: 0.25,  // 参考值（实际 UI 动效见 CSS 变量 --duration-ui）
  rotationSpeed: 0.12,         // 自转 rad/s（约 52 秒一圈，单位弧度/秒）
  defaultParticleSpread: 0.32, // 点云扩散度默认值（0 ~ 1）
  defaultExplosion: 0.72,      // 部件展开度默认值（0 ~ 1）
  defaultScanSpeed: 1,         // 扫描速度默认倍率
  scanSpeedMin: 0.5,
  scanSpeedMax: 2,
  scanSpeedStep: 0.1,
  scanProgressReportIntervalMs: 70,
};
```

- 改总节奏：改上面的各 `*Duration`；过渡内部各阶段按总时长比例编排（例如粒子过渡 0.25s / 0.85s / 1.6s 对应比例 0.16 / 0.54 / 1.0）。
- 改自转速度：`rotationSpeed`。
- 改默认滑杆：`defaultParticleSpread`、`defaultExplosion`、`defaultScanSpeed`；`复位` 会恢复到这些值。
- 扫描速度范围在 `scanSpeedMin/Max/Step`，UI 滑杆自动读取。

### 3.2 模型、点云、解构、扫描与相机（`src/config/scene.ts`）

| 配置字段 | 作用 |
| --- | --- |
| `geometry.segmentCount` | 结构部件数量（默认 36，推荐 24–48） |
| `geometry.ringRadius` / `waveAmplitude` / `twistTurns` | 环形路径半径、上下起伏、截面扭转圈数 |
| `geometry.partWidth` / `partHeight` / `partLength` / `chamfer` / `bevel` | 部件倒角八边形截面尺寸与倒角参数 |
| `geometry.partScaleVariation` | 部件原始比例沿环路的轻微变化 |
| `pointCloud.desktopCount` / `mobileCount` | 点云采样数量（6000 / 3200） |
| `pointCloud.seed` | 固定随机种子（采样、散开方向可复现） |
| `pointCloud.size` / `sizeJitter` | 点尺寸与随机变化 |
| `pointCloud.scatterDistance` / `scatterRandomMix` | spread=1 时最大散开距离；法线与随机方向混合比例 |
| `pointCloud.frontWidth` | 扫描前沿高亮宽度（世界单位） |
| `wireframe.observeOpacity` / `explodeOpacity` / `scanOpacity` | 三种场景下的线框透明度 |
| `scan.padding` / `gridDivisions` | 扫描平面边距、网格密度 |
| `scan.fillOpacity` / `gridOpacity` / `borderOpacity` / `ghostOpacity` | 扫描面、网格、边框、未扫描幽灵点透明度 |
| `explode.distance` / `stagger` | 解构最大分离距离；按部件顺序的错峰比例 |
| `explode.introDistance` / `introStagger` | 开场部件聚合偏移距离与错峰 |
| `explode.rotationAngle` | 解构时附加旋转角度（弧度） |
| `camera.position` / `target` / `fov` | 初始相机与观察目标 |
| `camera.mobileDistanceScale` | 移动端竖屏拉远倍数 |
| `camera.explodePullback` | 解构时相机额外后移比例（0.16 = 16%） |
| `camera.minDistance` / `maxDistance` | 缩放范围 |
| `solid.color` / `roughness` / `metalness` / `flatShading` | 哑光陶瓷实体材质 |
| `solid.ambientIntensity` / `hemisphere*` / `keyLight*` / `fillLight*` | 灯光亮度、位置与颜色 |
| `reference.*` | 底部网格、坐标轴、刻度环 |
| `renderer.dpr` | 设备像素比上限 |

> `scan.padding` 同时影响 `ScanPlane` 尺寸、扫描起止位置和着色器局部 X 范围（包围盒），修改后无需其他同步；`geometry` 参数变化会改变 `CoreGeometryData.bounds`，并自动反映到扫描与解构。

---

## 4. 修改主题色、布局与按钮

### 4.1 颜色

- 二维主题：`src/styles/theme.css` 的 `:root`：`--color-background #E2E1D8`、`--color-surface #EFEEE5`、`--color-ink #333D36`、`--color-muted #5B655A`（为小字号对比度略深于 V2 初始值）、`--color-border`、`--color-grid`、`--color-scan`、`--color-accent`、`--color-accent-strong`、`--color-on-accent`。
- 三维颜色：`src/config/scene.ts` 的 `THREE_COLORS`（与 CSS 变量一一对应）以及 `solid.color`（实体陶瓷色）、灯光颜色。**改主题色时两处同步修改。**
- 着色器颜色通过 `new THREE.Color(THREE_COLORS.*)` 传入；修改后无需改 GLSL。

### 4.2 布局

- 桌面端：`.experience` 为三行 grid（header / stage / footer）；`.stage` 为 `var(--mode-width) minmax(0,1fr) auto` 三列（左侧模式指令、中央视口、右侧参数面板）。
- 栏宽在 `theme.css` 的 `--mode-width` / `--metrics-width` 修改；`@media (max-width: 1240px)` 会覆盖为更窄的栏宽。
- 参数面板折叠由 `MetricsPanel` 的 `state.metricsOpen` 控制，`.metricsCollapsed` 把宽度收窄为 56px；移动端收为顶部一行“参数 +”。
- 移动端（`@media (max-width: 900px)`）：`.experience` 转为纵向 flex，`.stage { display: contents; }` 让子项直接参与排序；顺序为 header → viewport(48dvh) → modePanel(2×2 按钮) → controlBar → metricsPanel。修改顺序只需调整这些 `order` 值。
- 视口与 UI 动效 CSS 都在 `experience.module.css`；GSAP 只负责三维参数，不写 CSS。

### 4.3 按钮与控件

- 主模式按钮：`.modeButton` / `.modeButtonSelected`（反色背景 + 暗铜实心标记 + 边框，不只靠颜色）；悬停 `.modeButton:hover` 只做轻量背景变化。
- 底部控制：`.controlButton`、`.controlButtonOn`（开启 / 激活反色）、`.controlButtonPrimary`（复位）；`:disabled` 透明度降低并有原因提示（`title` 或 `.controlsNote`“过渡完成后可调”）。
- 分段切换：`.segmentedControl` / `.segmentButton` / `.segmentButtonActive`。
- 滑杆：`RangeControl` 组件 + `.rangeControl` / `.rangeInput`；通过 CSS 变量 `--range-progress` 绘制已填充轨道。
- 操作说明：`.helpOverlay` / `.helpPanel`；`prefers-reduced-motion` 段关闭所有 CSS 动画与悬停位移。

---

## 5. 几何核心与如何替换模型

核心生成在 `src/scene/geometry/createCoreGeometry.ts`：

```text
createPartGeometry()  倒角八边形截面沿局部 X 挤出 → 单个结构部件几何
createParts()         沿扭曲环形路径 P(θ) = (R cosθ, A sin2θ, R sinθ)
                      计算每个部件的：basePosition / baseQuaternion / baseScale /
                      introOffset / explodeOffset / explodeQuaternion / order
computeBounds()       用同一部件几何计算装配状态包围盒（minX/maxX/spanX 等）
samplePoints()        按三角面面积从同一部件几何采样 → 点云局部位置 / 法线
EdgesGeometry         从同一部件几何提取真实棱边 → 线框局部顶点
```

- **点云**：`createCoreGeometry` 中按部件平均分配采样数量（余数给前几个部件），每个点保存 `localPositions`（部件局部）、`partIndices`、`basePositions`（装配位置）、`scatterDirections`（法线 + 固定随机方向）、`scatterDistances`、`aScan`（装配局部 X 归一化，用于扫描遮罩）、`aSize`。
- **线框**：将 `EdgesGeometry(partGeometry, 26)` 的棱边顶点按部件平铺到 `wire.localPositions`，每帧用 `computePartMatrix` 变换后写入 position buffer；`aScan` 在装配状态下预计算。
- **实体**：`SolidMesh` 用 `InstancedMesh(partGeometry, count=segmentCount)`；每帧 `computePartMatrix(part, introOffset, explodeAmount)` 写入 `instanceMatrix`。
- **解构 / 开场错峰**：`computePartMatrix` 根据 `part.order` 对 `introOffset` 与 `explodeAmount` 做逐部件延迟：
  `perPart = clamp01(progress * (1 + stagger) - order * stagger)`；所以滑块拖到 1 时所有部件都精确到位。

### 替换为其他程序几何体的步骤

1. 修改 `createPartGeometry()` 返回新的部件几何（例如使用 `CapsuleGeometry`、`ExtrudeGeometry` 其他截面等），确保有 `position` 属性与三角面；保留 `geometry.computeBoundingBox()`。
2. 修改 `createParts()` 中的路径 / 朝向 / 尺寸策略；保持 `PartData` 字段完整（特别是 `order`、`introOffset`、`explodeOffset`、`explodeQuaternion`）。
3. 点云、线框、扫描、解构会自动跟随同一 `partGeometry` 与 `bounds`；`createCoreGeometry` 的采样与 `EdgesGeometry` 无需改。
4. 若更换整个物体（例如不再使用部件实例），仍建议保留 `CoreGeometryData` 结构并更新各对象组件；若只是换形状，上述两步即可。
5. 调整 `SCENE_CONFIG.camera`、`explode.distance`、`scan.padding`、`pointCloud.scatterDistance` 让构图与扩散/解构在视口内。
6. 更新 `MetricsPanel` 中的“部件数量 / 结构部件”展示（若部件数由配置自动读取则无需改）。
7. 运行 `npm run typecheck && npm run lint && npm run build` 并在四个模式中检查点云 / 线框 / 扫描 / 解构轮廓是否一致。

---

## 6. 新增一个交互模式（完整步骤）

以新增 `"reflect"`（反射）模式为例，按 V2 要求的流程：

1. **类型**：`src/types/spatial.ts`
   - 在 `SceneMode` 加入 `"reflect"`。
   - 如需要新参数，在 `SceneParams` 加字段（例如 `reflectMix: number`）并同步 `createInitialSceneParams`、`finalParamsFor` 与各过渡末尾的 `tl.set(params, {...}, duration)` 精确值。
2. **配置**：`src/config/animation.ts` 增加 `reflectDuration`；`src/config/scene.ts` 的 `MODE_META` 增加 `reflect: { label, code, description }`，并把 `"reflect"` 加入 `MODE_ORDER`（自动生成第 5 个按钮与快捷键索引）。
3. **过渡**：新建 `src/scene/transitions/reflectTransition.ts`，导出 `buildReflectTransition(params, { reducedMotion })`，像其他文件一样只操作 `params` 并返回 `gsap.core.Timeline`；在 `transitionController.ts` 的 `createModeTimeline` 增加 `case "reflect"`，在 `finalParamsFor` 增加该模式精确最终参数。若需要新的控制（滑杆等），在控制器中增加 setter 方法（仅在该模式稳定时直接写 `params`）。
4. **按钮 / 控制 / UI**：`ModeNavigation` 自动按 `MODE_ORDER` 渲染；在 `SceneControls.tsx` 的 `modeControls` 中增加 `mode === "reflect"` 的专用控件；在 `MetricsPanel.tsx` 增加该模式的实际参数行；必要时在 `HelpPanel.tsx` 说明中补充。
5. **验收**：`requestMode("reflect")` 从每个模式进入、过渡中快速打断、复位、减少运动偏好；移动端按钮网格 `repeat(2, ...)` 已能自动容纳第 5 个按钮；检查 `npm run typecheck / lint / build`。

> 同一模式内部如果还需要次级状态（类似 observe 的实体/线框），参考 `controller.setWireframe`：只在 `activeMode === targetMode && status === "ready"` 时创建短 GSAP tween，并在模式请求到来时由 `cancelCurrent()` 自动让位。

### 新增过渡场景检查清单

- [ ] 新时间轴是否从 `params` 当前值开始（不依赖旧进度或重置跳变）？
- [ ] 是否在结尾把该模式需要的全部属性精确 `set` 到最终值（避免残留扫描面 / 幽灵点）？
- [ ] 是否在控制器 `createModeTimeline` 与 `finalParamsFor` 中都覆盖新模式？
- [ ] `useExperience` 是否需要新的 UI 状态字段与 setter？
- [ ] 键盘快捷键（如需单独键位）与操作说明是否更新？
- [ ] 减少运动偏好下是否使用极短时长（过渡构建器里统一用 `scale = reducedMotion ? 0.05 : 1`）？

---

## 7. 实际命令与常见问题

```bash
cd spatial-reconstruction

npm install          # 安装依赖（V2 含 gsap）
npm run dev          # 开发服务器（Turbopack），默认 http://localhost:3000
npm run typecheck    # tsc --noEmit
npm run lint         # eslint .（ESLint 9 + eslint-config-next 16；Next 16 无 next lint）
npm run build        # 生产构建
npm start            # 生产服务，可加 -- -p 3100
```

常见问题：

- **局域网 IP 打开只显示加载占位**：Next.js 16 开发模式默认拦截非 localhost 的 dev 资源。已在 `next.config.ts` 配置 `allowedDevOrigins: ["10.132.167.133", "10.*.*.*", "192.168.*.*", "172.*.*.*"]`；修改后需重启 `npm run dev`。生产模式 `npm start` 无此限制。
- **必须从 `spatial-reconstruction` 目录运行 npm 命令**：项目位于仓库子目录；在仓库根目录运行会报找不到 `package.json`。
- **过渡中控制按钮置灰**：模式专用滑杆需要等该模式过渡完成（`status === "ready"`）再调；主模式按钮、自动旋转、重置视角、复位与扫描暂停 / 重扫在过渡中仍可用。
- **调整扫描速度无效**：速度只在扫描模式且进入后生效；若已暂停，改速度不会自动恢复，需点击“继续扫描”。
- **想暂停自动旋转**：点击“自动旋转”；旋转角保存在 `GeometryCore` 的 ref 中，关闭再开启不会跳回默认角度。
- **减少运动偏好**：系统开启后 `SpatialExperience` 检测并把开关交给 `useExperience`；控制器跳过开场、所有过渡时长缩放到 5%，默认自动旋转关闭；核心模式仍可手动操作。
- **资源清理**：`GeometryCore` 卸载时 `geometryData.dispose()` 释放部件 / 点云 / 线框几何；`SpatialGrid`、`ScanPlane`、`ExplodeGuides` 在各自 `useEffect` 清理手写几何；GSAP 时间轴在 `useExperience` 卸载 `dispose()` 与场景卸载 `detachScene()` 中终止；相机重置 tween 在 `CameraRig` 清理函数中 `kill()`。
- **如何确认模式状态**：Header 右侧显示当前稳定模式或“切换至 X / TRANSITIONING”；左侧选中按钮跟随 `targetMode`；右侧“当前形态”跟随 `targetMode`；控制栏显示该模式的目标操作，过渡中禁用并提示原因。



