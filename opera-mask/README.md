# 千面 QIAN MIAN · 中国古代戏曲面具数字戏台

以中国古代戏曲脸谱为灵感的实时三维交互动画。四面原创脸谱（赤 · 忠义、墨 · 刚正、金 · 神威、霜 · 机谋）完全由代码生成：Three.js 参数曲面塑造带背壳、侧壁与真实镂空眼的实体面具，Canvas 2D 绘制脸谱纹样，GSAP 驱动入戏与变脸过渡。

项目不依赖任何外部图片、模型、字体或音频素材，全部视觉与动效均在浏览器内实时计算。

## 快速开始

在 `opera-mask` 目录执行：

```bash
npm install      # 首次安装依赖
npm run dev      # 启动开发服务器（http://localhost:3000）
npm run typecheck
npm run lint
npm run build
npm run start    # 预览生产构建
```

> 需要 Node.js 20.9+。首次进入页面会等待约 1 秒加载三维戏台，随后播放约 2.8 秒的「入戏」开场。

## 体验内容

| 角色 | 色彩与纹样 | 关键词 |
| --- | --- | --- |
| **赤 · 忠义** | 朱砂罩面、墨色鬓角、火焰额纹、丹凤吊眼 | VERMILION / LOYALTY |
| **墨 · 刚正** | 玄墨底色、白眉入鬓、额月金纹、金线勾颊 | INK / JUSTICE |
| **金 · 神威** | 泥金罩面、三目神纹、青绿云纹、朱砂眉弓 | GILT / DIVINITY |
| **霜 · 机谋** | 霜粉底色、剑眉斜飞、胭脂眼尾、面裂暗纹 | FROST / INTRIGUE |

### 交互方式

- **选相**：点击左侧脸谱栏（移动端位于底部控制条上方），或按 `1`–`4`。
- **变脸**：点击底部「变脸」或按 `空格`，面具整圈旋转并在背面换相，伴随金光、冲击光环与墨金粒子爆发；连续点击会从当前旋转角度无缝衔接。
- **描金**：点击「描金」或按 `G`，面具表面浮现疏朗的金线轮廓，同时金边、额饰与光环刻度增亮。
- **巡演**：点击「巡演」或按 `A`，每停留约 3.2 秒自动变脸到下一面，可随时再点一次或手动选相停止。
- **自转**：点击「自转」或按 `O` 开关面具缓慢自转（默认关闭，进入页面时正面稳定展示）。
- **视角**：拖动可 360° 水平环绕、上下俯仰观察实体面具与背面，滚轮 / 双指缩放；点击「重置视角」或按 `R` 平滑回到初始机位。默认机位接近正面，不再自动旋转干扰观察。
- **题记**：点击右上角「题记」查看作品说明与快捷键，`Esc` 关闭。
- **跳过入戏**：开场期间右上角出现「跳过入戏」。

## 技术架构

- **Next.js 16 App Router + React 19 + TypeScript**：`src/app/page.tsx` 服务端组件组装客户端体验；三维场景通过 `next/dynamic(..., { ssr: false })` 仅在浏览器加载。
- **Three.js + React Three Fiber**：面具由正面壳体、沿法线内缩的背壳、闭合侧壁、金色包边管与描金线组成；月轮光环、立体珠串丝绦与粒子也均为程序化几何体；`OrbitControls` 提供无水平限位的观察控制。
- **真实镂空眼**：脸谱贴图最后一步用 `destination-out` 擦出杏仁形双眼 alpha 区域，配合材质 `alphaTest` 形成真实眼洞，从眼洞可见暗色内壳，不再使用画出来的“眼珠”。
- **Canvas 2D 程序化贴图**：`src/scene/maskTextures.ts` 用贝塞尔笔触、渐变与固定种子冰裂纹绘制四面 944×1400 脸谱贴图，同时生成光晕与暖调环境贴图。
- **GSAP**：唯一的过渡控制器 `MaskTransitionController` 写入普通参数对象 `params`，三维组件每帧只读；入戏、变脸、描金互相独立且可安全打断。
- **CSS Modules**：墨色 / 宣纸 / 朱砂 / 鎏金主题，桌面端左右题签 + 底部控制条，≤900px 自适应为顶部题签 + 底部四列选相与五键控制条。

### 可访问性与健壮性

- 支持 `prefers-reduced-motion`：跳过开场，变脸改为 0.22 秒交叉换相且不做整圈旋转，默认关闭自转与悬浮晃动，UI 入场动画关闭。
- 所有交互控件为原生 `button`，具备 `aria-pressed` / `aria-expanded` / `aria-label`，并带清晰键盘焦点环；题记浮层支持焦点进入、`Esc` 关闭与焦点归还。
- WebGL 不可用、场景抛错或 12 秒未就绪时给出明确提示；客户端错误由 `SceneBoundary` 捕获，不会白屏。
- 自转默认关闭，三维画面只保留极轻微的呼吸起伏与用户拖动；开启自转后面具缓慢旋转，减少动态偏好下默认保持静止。

## 目录结构

```
opera-mask/
├── src/
│   ├── app/                 # layout / page / globals.css / icon.svg
│   ├── components/
│   │   ├── experience/      # MaskExperience、SceneBoundary
│   │   └── ui/              # MaskHeader、PersonaRail、InfoPanel、MaskControls、AboutPanel
│   ├── config/              # 角色文案与配色、场景参数、动画时长
│   ├── hooks/               # useMaskExperience
│   ├── scene/               # MaskScene、MaskCore、Ornaments、Particles、CameraRig、SceneEnvironment
│   │   ├── geometry/        # maskShape.ts 参数曲面 / 金边 / 描金线
│   │   ├── maskTextures.ts  # 程序化脸谱贴图、光晕、环境贴图
│   │   └── transitions/     # maskController.ts GSAP 过渡时间轴
│   ├── styles/              # theme.css、experience.module.css
│   ├── types/               # 共享类型
│   └── utils/               # 数学与固定种子随机
├── docs/
│   ├── DEVELOPMENT.md
│   └── FILE_STRUCTURE.md
├── next.config.ts
├── package.json
└── README.md
```

更多开发说明见 `docs/DEVELOPMENT.md`，逐文件职责见 `docs/FILE_STRUCTURE.md`。

## 说明

- 四面脸谱均为原创设计，取意传统戏曲脸谱的配色与勾线语言，不对应任何具体剧目、文物或既有作品。
- 未包含背景音乐或音效。
- 局域网预览：开发服务器默认允许常见内网网段访问（见 `next.config.ts` 的 `allowedDevOrigins`），终端打印的 Network 地址可直接在手机打开。
