/**
 * 文件作用：任意状态 → 结构观测（完整几何）的重组过渡，以及跳过开场的快捷过渡。
 *
 * 动画逻辑：
 * - 点云 / 扫描平面 / 定位线淡出，部件从解构位置回到原始位置。
 * - 实体或线框按当前观测形式交叉显现。
 * - 保持用户当前观察视角（相机只回收解构时的额外后移量）。
 */

import gsap from "gsap";
import { ANIMATION_CONFIG } from "@/config/animation";
import { SCENE_CONFIG } from "@/config/scene";
import type { SceneParams } from "@/types/spatial";

export type ObserveTransitionOptions = {
  wireframe: boolean;
  reducedMotion: boolean;
};

export function buildObserveTransition(
  params: SceneParams,
  options: ObserveTransitionOptions,
): gsap.core.Timeline {
  const scale = options.reducedMotion ? 0.05 : 1;
  const duration = ANIMATION_CONFIG.observeDuration * scale;
  const finalSolid = options.wireframe ? 0 : 1;
  const finalWire = options.wireframe ? SCENE_CONFIG.wireframe.observeOpacity : 0;
  const tl = gsap.timeline();

  // 空间参考与开场偏移收尾
  tl.to(
    params,
    { introOffset: 0, referenceOpacity: 1, duration: duration * 0.25, ease: "power2.out" },
    0,
  );
  // 隐藏不属于观测模式的扫描 / 点云 / 定位辅助
  tl.to(
    params,
    {
      scanMask: 0,
      pointOpacity: 0,
      scanPlaneOpacity: 0,
      locatorOpacity: 0,
      pointSpread: 0,
      duration: duration * 0.45,
      ease: "power2.inOut",
    },
    0,
  );
  tl.to(params, { scanReveal: 1, duration: duration * 0.4, ease: "none" }, 0);
  // 结构部件从解构位置返回原位
  tl.to(params, { explodeAmount: 0, duration: duration * 0.85, ease: "power3.inOut" }, 0);
  // 相机回收解构时增加的后移量
  tl.to(params, { cameraDistanceMix: 0, duration: duration * 0.8, ease: "power2.inOut" }, 0);
  // 实体与线框交叉显现
  tl.to(
    params,
    { solidOpacity: finalSolid, duration: duration * 0.7, ease: "power2.out" },
    duration * 0.2,
  );
  tl.to(
    params,
    { wireOpacity: finalWire, duration: duration * 0.7, ease: "power2.out" },
    duration * 0.2,
  );

  tl.set(
    params,
    {
      introOffset: 0,
      referenceOpacity: 1,
      solidOpacity: finalSolid,
      wireOpacity: finalWire,
      pointOpacity: 0,
      pointSpread: 0,
      explodeAmount: 0,
      scanPlaneOpacity: 0,
      scanProgress: 0,
      scanReveal: 1,
      scanMask: 0,
      locatorOpacity: 0,
      cameraDistanceMix: 0,
    },
    duration,
  );

  return tl;
}

/** 跳过开场：约 0.35 秒收拢到稳定的结构观测状态。 */
export function buildSkipIntroTransition(
  params: SceneParams,
  options: { reducedMotion: boolean },
): gsap.core.Timeline {
  const scale = options.reducedMotion ? 0.05 : 1;
  const duration = ANIMATION_CONFIG.introSkipDuration * scale;
  const tl = gsap.timeline();

  tl.to(
    params,
    {
      introOffset: 0,
      referenceOpacity: 1,
      solidOpacity: 1,
      wireOpacity: 0,
      pointOpacity: 0,
      pointSpread: 0,
      explodeAmount: 0,
      scanPlaneOpacity: 0,
      scanProgress: 0,
      scanReveal: 1,
      scanMask: 0,
      locatorOpacity: 0,
      cameraDistanceMix: 0,
      duration,
      ease: "power2.out",
    },
    0,
  );

  return tl;
}
