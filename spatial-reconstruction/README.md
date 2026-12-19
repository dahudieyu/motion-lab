# FLORA // MORPH · 千面之花

Next.js App Router 移植版，来源为 [YANGYOUHENG1/flora-morph](https://github.com/YANGYOUHENG1/flora-morph/tree/17694dde5c591ffdae4f2621f664edbfaec25eeb)。来源记录见 [UPSTREAM.md](src/flora/UPSTREAM.md)。

使用 Node.js 20.9 或更新版本。安装依赖后运行开发服务器。

```sh
npm ci
npm run dev
```

首页 http://localhost:3000/ 直接挂载 React 应用，Three.js 在浏览器中初始化。Tailwind CSS 由 PostCSS 编译，两套字体随项目依赖本地提供。

数字键 1–6 切换风格，T 切换过场，P 巡展，空格自转，H 沉浸，M 声景，S 截图。千面融合下按 R 重新组合花瓣。

检查命令为 npm run typecheck、npm run lint 和 npm run build。

## 当前架构

- `src/app` 提供 Next.js 路由、字体和全局样式。首页在客户端加载 `src/flora/App.tsx`。
- `src/engine` 提供 WebGL 渲染器、帧循环、轨道相机、后期处理与缓动函数。这里不依赖花朵模型或 React。
- `src/flora/components/FloraCanvas.tsx` 挂载和销毁 `FloraEngine`。React 管理界面与用户选择，逐帧更新在 Three.js 内完成。
- `src/flora/scene/FloraEngine.ts` 协调场景、过场时钟、镜头、灯光、着色器和粒子。模型装配见 `geometry/FlowerModel.ts`，灯光见 `environment/FlowerLights.ts`，花体材质插值见 `materials/anatomy.ts`。
- `src/flora/scene/animation` 中的 `preparePetals.ts` 保存切换瞬间的姿态，`motionProfile.ts` 定义时间和视场角，`modes/` 计算各过场的轨迹，`updatePetals.ts` 应用变换并在结束时归位。

新作品可以复用 `src/engine` 并提供自己的场景和逐帧回调。卸载时先停止帧循环，再解绑事件、释放控制器、场景资源和后期处理，最后释放渲染器并移除画布。

运行 `npm test` 检查 40 片花瓣在八种过场及两套时长下的中途切换、材质和归位。测试在 Node.js 中运行，着色器和最终画面仍需浏览器验证。

旧实验的源码、文档和原依赖清单保留在 [archive/spatial](archive/spatial/README.md)，已从当前 TypeScript 和 ESLint 检查范围中排除。
