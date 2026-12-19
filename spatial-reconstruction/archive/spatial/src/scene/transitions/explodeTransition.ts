/**
 * 文件作用：任意状态 → 几何解构（部件分离）的过渡动画。
 *
 * 时间编排（按总时长 1.8 秒的比例）：
 * - 0–0.3s：隐藏点云 / 扫描平面，恢复可辨识的实体部件轮廓。
 * - 0.3–1.3s：部件按空间顺序插值到分离目标，同时出现定位线与辅助边线。
 * - 1.3–1.8s：运动减速稳定，相机适度后移以容纳完整阵列。
 */

import gsap from "gsap";
import { ANIMATION_CONFIG } from "@/config/animation";
import { SCENE_CONFIG } from "@/config/scene";
import type { SceneParams } from "@/types/spatial";

export type ExplodeTransitionOptions = {
  /** 目标展开度 0 ~ 1。 */
  explodeAmount: number;
  reducedMotion: boolean;
};

export function buildExplodeTransition(
  params: SceneParams,
  options: ExplodeTransitionOptions,
): gsap.core.Timeline {
  const scale = options.reducedMotion ? 0.05 : 1;
  const duration = ANIMATION_CONFIG.explodeDuration * scale;
  const tl = gsap.timeline();

  // 0–0.3s：整理旧模式元素并恢复完整部件轮廓
  tl.to(
    params,
    {
      introOffset: 0,
      referenceOpacity: 1,
      scanMask: 0,
      scanPlaneOpacity: 0,
      pointOpacity: 0,
      pointSpread: 0,
      duration: duration * 0.25,
      ease: "power2.inOut",
    },
    0,
  );
  tl.to(params, { scanReveal: 1, duration: duration * 0.15, ease: "none" }, 0);
  tl.to(
    params,
    { solidOpacity: 1, duration: duration * 0.2, ease: "power2.out" },
    duration * 0.02,
  );
  // 解构状态保留较淡的真实边线，便于辨识每个部件的几何形状
  tl.to(
    params,
    {
      wireOpacity: SCENE_CONFIG.wireframe.explodeOpacity,
      duration: duration * 0.3,
      ease: "power1.out",
    },
    duration * 0.08,
  );

  // 0.3–1.3s：部件展开 + 定位线延伸（错峰延迟在 geometry 中按 part.order 计算）
  tl.to(
    params,
    {
      explodeAmount: options.explodeAmount,
      locatorOpacity: 0.55,
      duration: duration * 0.56,
      ease: "power3.inOut",
    },
    duration * 0.17,
  );

  // 1.3–1.8s：相机平滑后移，给完整解构阵列留出空间
  tl.to(
    params,
    { cameraDistanceMix: 1, duration: duration * 0.36, ease: "power2.inOut" },
    duration * 0.6,
  );

  tl.set(
    params,
    {
      introOffset: 0,
      referenceOpacity: 1,
      solidOpacity: 1,
      wireOpacity: SCENE_CONFIG.wireframe.explodeOpacity,
      pointOpacity: 0,
      pointSpread: 0,
      explodeAmount: options.explodeAmount,
      locatorOpacity: 0.55,
      scanPlaneOpacity: 0,
      scanProgress: 0,
      scanReveal: 1,
      scanMask: 0,
      cameraDistanceMix: 1,
    },
    duration,
  );

  return tl;
}
