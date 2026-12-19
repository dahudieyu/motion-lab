# 开发说明

## 环境与命令

- Node.js 20.9 或更新版本。
- 所有命令都在 `opera-mask/` 目录执行：

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 启动开发服务器（默认 3000 端口） |
| `npm run typecheck` | TypeScript 严格模式检查（`tsc --noEmit`） |
| `npm run lint` | ESLint（`eslint-config-next` + TypeScript 规则） |
| `npm run build` | 生产构建 |
| `npm run start` | 启动生产服务器（需先 `build`） |

## 数据流与动画控制

```
UI 操作 / 键盘 / 巡演定时器
        │
        ▼
useMaskExperience（React 状态：selectedId、sceneMaskId、phase、gilded、autoPlay…）
        │
        ▼
MaskTransitionController（唯一 GSAP 时间轴）
        │  写入
        ▼
params { intro, introSpin, flip, scale, maskOpacity, halo, flash, burst, gild }
        │  useFrame 只读
        ▼
MaskCore / Ornaments / Particles
```

关键约定：

1. **单一写入者**：`params` 只由 `maskController.ts` 中的 GSAP 时间轴修改；三维组件在 `useFrame` 中只读并换算为旋转、缩放、透明度、发光强度等。
2. **换相发生在背面**：每次变脸累计 `flip +1`（对应绕 Y 轴 2π）；`onUpdate` 检测到 `flip` 越过半圈时调用 `onApplyMask(id)`，React 状态 `sceneMaskId` 更新，`MaskCore` 换上新的脸谱贴图与配色。中途打断时旧时间轴被 kill，新时间轴从当前 `flip` 继续累加，因此不会跳变。
3. **减少动态偏好**：`controller.setReducedMotion(true)` 会将 `spinDelta` 设为 0、时长缩为 0.22 秒，并在过渡中点直接换相；开场直接跳到稳定状态。
4. **描金独立补间**：`setGilded` 单独 tween `params.gild`，不影响变脸时间轴；`MaskCore` 由 `gild` 驱动金线可见度、金边自发光与光晕尺寸。
5. **自转与视角分离**：自转默认关闭；自转角度只保存在 `MaskCore` 的 `rotationRef`，每帧累加 `autoRotateSpeed · delta`。用户拖动只交给 `OrbitControls` 控制相机，不改写面具旋转参数；水平方向不设限位，可 360° 环绕观察。

### 巡演模式

`useMaskExperience` 在 `autoPlay === true` 且 `phase === "idle"` 时设置 `ANIMATION_CONFIG.autoPlayHoldMs`（3200ms）定时器，到时调用 `controller.selectMask(nextId)` 并同步 `selectedId`。手动选相或点击「变脸」会关闭巡演；关闭巡演时 effect 清理定时器。

## 三维场景构成

| 组件 | 内容 |
| --- | --- |
| `MaskScene` | 透明 `Canvas`（`alpha: true`）、相机（fov 33，初始机位 `[1.1, 0.32, 6.55]`）、灯光：暖白主光、角色色侧后光、背后点光与低强度环境光；挂载时调用 `controller.startIntro()` |
| `MaskCore` | 正面参数曲面（`alphaTest` 镂空眼）、内缩背壳、闭合侧壁、漆面 `MeshPhysicalMaterial`（clearcoat 0.55）、金色包边管、描金 `LineSegments`、光晕 `Sprite`、金色冲击环 |
| `Ornaments` | 三条同心光环（金 / 角色色 / 金）、60 条刻度线、底部舞台细环、两侧立体珠串与圆柱丝绦（从侧面看也有体积） |
| `Particles` | 环境金尘（桌面 300 / 移动 160，整体位于面具后方、着色器漂移）+ 变脸爆发粒子（320），均 `AdditiveBlending` |
| `CameraRig` | `OrbitControls`：禁用平移，水平不设限位（360° 环绕），距离 3.4–11.5、极角 0.42–2.4rad；`viewResetToken` 变化时 GSAP 平滑复位 |
| `SceneEnvironment` | 通过 `<primitive attach="environment">` 挂载程序化等距柱状环境贴图（1024×512） |

### 面具几何

`src/scene/geometry/maskShape.ts` 负责整个实体壳体：

- **无折叠轮廓映射**：先以椭圆网格映射把方参数 `(s, t) ∈ [-1,1]²` 压入圆盘（内部雅可比恒正），再沿每条射线乘以 `目标轮廓极径 / 基础边界极径`。两条极径都来自 1024 点查找表：基础边界由椭圆映射采样得到，目标轮廓由 18 个世界坐标控制点经闭合 `CatmullRomCurve3` 采样得到。这样得到光滑鹅蛋脸，太阳穴处不会折叠翻边。
- **面部浮雕**：`maskSurfacePoint(s, t)` 在壳体弧度 `0.47·(1−r²)^0.68` 上叠加高斯起伏：鼻梁（0.165）、鼻尖（0.078）、鼻翼、眉弓、浅眼窝、颧骨、嘴唇与唇缝、下巴、额头。法线朝外，边缘回到 `z ≈ 0`。
- **实体壳**：网格 96×96 段（9,409 顶点）；背壳 `back` 沿正面法线向内偏移 `thickness = 0.065`；侧壁 `side` 连接前后边界；`rim` 沿前缘生成闭合 `TubeGeometry`；`gild` 为 11 条横向 + 8 条纵向参数曲线（沿法线外移 0.007）离散出的 `LineSegments`。
- **平面 UV**：`u = 0.5 + x / (2·0.783)`、`v = 0.5 + y / (2·1.16)`，与 944×1400 画布宽高比一致，脸谱在边缘不被挤压变形。

### 贴图绘制

`src/scene/maskTextures.ts`：

- 画布 944×1400（宽高比与面具物理比例一致），`SRGBColorSpace`，各向异性 8，带 alpha 通道。
- 公共工具：`mirrored` 左右镜像、`brush/brushV` 变宽毛笔笔触、`paintEyes` 眼部妆面（墨色上挑眼尾、下眼影、眼周底色、金色眼线）、`paintNoseBase`、`paintMouth`、`paintTopBand`、`paintCrackle`（固定种子冰裂）、`paintVignette`。
- **真实镂空眼**：`createPaintTexture` 在绘制完成后调用 `cutEyeHoles(ctx)`，用 `globalCompositeOperation = "destination-out"` 按 `EYE_HOLE`（`du 0.18, v 0.586, rx 0.088, ry 0.033, tilt -0.13`）擦出杏仁形眼洞。材质设置 `alphaTest = 0.45`，丢弃透明片元，露出面具暗色内壳。
- 四个画家函数 `paintHong / paintMo / paintJin / paintShuang` 分别绘制底色、色块、纹样、眉眼嘴鼻；赤的额纹为金色外焰 + 朱砂内焰 + 两侧火舌的火焰宝珠。
- `createMaskTextures()` 一次性生成四张贴图；`createGlowTexture()` 生成柔光贴图；`createEnvironmentTexture()` 生成暖调反射环境。全部在组件卸载时 dispose。

## 样式与响应式

- 主题变量集中在 `src/styles/theme.css`；角色切换只更新 `MaskExperience` 上的 `--accent` / `--aura` 两个 CSS 变量与背景光晕。
- 桌面端（>900px）：顶部标题、左侧选相栏、右侧题签、底部控制条。
- 移动端（≤900px）：题签移到标题下方并压缩为名称 + 一行题词；选相栏变成底部四列网格；控制条五键等分、文字与英文代号上下排列；隐藏纹样与色谱以让出面具视野。
- 背景：`::stageBackdrop` 使用径向渐变 + 角色光晕 + 暗角 + 内联 SVG 噪点（feTurbulence），不使用外部图片。
- `prefers-reduced-motion: reduce` 会关闭所有 UI 入场 / 循环动画与过渡，并调整 `.personaRail/.infoPanel` 的静态位移。

## 常见问题

- **页面停在「候场 / CHECKING WEBGL」**：确认浏览器开启硬件加速与 WebGL；远程桌面或虚拟机可尝试启用 SwiftShader。
- **开局卡顿几秒**：首次生成四张 944×1400 Canvas 贴图与几何，属于正常初始化开销；之后切换面具无需重新绘制。
- **手机预览一直 loading**：确认与电脑在同一局域网，并使用终端打印的 Network 地址；`next.config.ts` 已允许常见内网网段作为 `allowedDevOrigins`。
- **想调参**：几何分段、相机与连线参数在 `src/config/scene.ts`；时长与速度在 `src/config/animation.ts`；角色文案、配色与贴图用色在 `src/config/masks.ts`。

## 验证记录

已在本地执行并通过：

- `npm run typecheck`、`npm run lint`、`npm run build`。
- 生产服务器（`next start -p 3109`）+ 无头 Edge（SwiftShader WebGL）自动验证：入戏开场、四面切换、连续打断变脸（墨 → 金 → 霜最终稳定在霜）、描金、题记打开 / `Esc` 关闭、键盘 `1` / `2` / 空格 / `G` / `O` / `R`、巡演自动换相、自转开关、390×844 移动端无横向溢出、`prefers-reduced-motion` 直接进入观相且自转关闭；页面无运行时错误。
- 截图人工检查（正面 / 3/4 侧 / 90° 侧 / 背面 / 俯视 / 拉近 / 描金）：轮廓平滑无折痕、无翻出的侧壁色片；眼洞真实透出暗色内腔；侧面与背面始终为闭合实体壳；立体丝绦在侧视时不再消失；相机可连续水平环绕 360°。
- 通过截图取色验证四面贴图差异：赤为朱红主色，墨为暗底月白，金为泥金高亮，霜为霜白主色。
