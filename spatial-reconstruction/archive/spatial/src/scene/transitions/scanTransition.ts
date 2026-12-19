/**
 * 文件作用：任意状态 → 空间扫描的过渡与扫描时间轴。
 *
 * 时间编排：
 * - prepare 阶段：把当前表现整理为可扫描参考物体（实体 / 点云 / 解构回收），
 *   扫描遮罩渐入，扫描平面展开到模型局部包围盒起点。
 * - scan 阶段：scanProgress 从 0 匀速到 1，同步驱动扫描平面、点云与线框显现。
 * - 扫描完成后：扫描平面淡出，保留完整重建形态。
 *
 * 暂停 / 继续由控制器直接 pause / play 整条 GSAP 时间轴，进度保持不重算；
 * 时间轴 timeScale 控制扫描速度倍率。
 */

import gsap from "gsap";
import { ANIMATION_CONFIG } from "@/config/animation";
import { SCENE_CONFIG } from "@/config/scene";
import type { SceneParams } from "@/types/spatial";

export type ScanTransitionOptions = {
  reducedMotion: boolean;
  /** true：取消当前扫描并从起点重新开始（准备阶段更短）。 */
  isRescan: boolean;
  onProgress: (progress: number) => void;
};

export function buildScanTransition(
  params: SceneParams,
  options: ScanTransitionOptions,
): gsap.core.Timeline {
  const scale = options.reducedMotion ? 0.05 : 1;
  const prepare =
    (options.isRescan
      ? ANIMATION_CONFIG.scanRescanPrepareDuration
      : ANIMATION_CONFIG.scanPrepareDuration) * scale;
  const scanDuration = ANIMATION_CONFIG.scanDuration * scale;
  const fadeOut = ANIMATION_CONFIG.scanPlaneFadeOut * scale;
  const tl = gsap.timeline();

  // 起点重置：进度归零；重新扫描时遮罩已经开启
  tl.set(params, { scanProgress: 0, scanReveal: 0, scanMask: options.isRescan ? 1 : 0 }, 0);
  options.onProgress(0);

  // 准备阶段：整理为可扫描参考物体
  tl.to(
    params,
    { introOffset: 0, referenceOpacity: 1, duration: prepare * 0.8, ease: "power2.out" },
    0,
  );
  tl.to(
    params,
    {
      solidOpacity: 0,
      pointOpacity: 1,
      pointSpread: 0,
      explodeAmount: 0,
      locatorOpacity: 0,
      cameraDistanceMix: 0,
      duration: prepare,
      ease: "power2.inOut",
    },
    0,
  );
  tl.to(
    params,
    {
      wireOpacity: SCENE_CONFIG.wireframe.scanOpacity,
      duration: prepare,
      ease: "power2.out",
    },
    0,
  );
  if (!options.isRescan) {
    // 遮罩从 0 平滑升到 1：点云由完整可见过渡为待扫描的淡幽灵状态
    tl.to(params, { scanMask: 1, duration: prepare, ease: "power1.inOut" }, 0);
  }
  tl.to(params, { scanPlaneOpacity: 1, duration: prepare, ease: "power2.out" }, 0);

  // 扫描阶段：局部 X 坐标从包围盒一端移动到另一端
  tl.to(
    params,
    {
      scanProgress: 1,
      duration: scanDuration,
      ease: "none",
      onUpdate: () => {
        params.scanReveal = params.scanProgress;
        options.onProgress(params.scanProgress);
      },
    },
    prepare,
  );

  // 完成后扫描平面淡出，模型保留完整重建形态
  const scanEnd = prepare + scanDuration;
  tl.to(
    params,
    { scanPlaneOpacity: 0, duration: fadeOut, ease: "power1.out" },
    scanEnd,
  );

  tl.set(
    params,
    {
      introOffset: 0,
      referenceOpacity: 1,
      solidOpacity: 0,
      wireOpacity: SCENE_CONFIG.wireframe.scanOpacity,
      pointOpacity: 1,
      pointSpread: 0,
      explodeAmount: 0,
      locatorOpacity: 0,
      scanPlaneOpacity: 0,
      scanProgress: 1,
      scanReveal: 1,
      scanMask: 1,
      cameraDistanceMix: 0,
    },
    scanEnd + fadeOut,
  );

  return tl;
}
