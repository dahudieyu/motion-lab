/**
 * 文件作用：首次进入的短开场过渡（约 2.4 秒）。
 *
 * 时间编排：
 * - 0–0.6s：空间参考网格与边界显现。
 * - 0.35–0.95s：实体部件淡入。
 * - 0.6–1.7s：部件从局部偏移位置有序聚合成完整结构。
 * - 1.7–2.4s：画面稳定，UI 模式与参数已就绪。
 */

import gsap from "gsap";
import { ANIMATION_CONFIG } from "@/config/animation";
import type { SceneParams } from "@/types/spatial";

export type IntroTransitionOptions = {
  reducedMotion: boolean;
};

export function buildIntroTransition(
  params: SceneParams,
  options: IntroTransitionOptions,
): gsap.core.Timeline {
  const scale = options.reducedMotion ? 0.05 : 1;
  const total = ANIMATION_CONFIG.introDuration * scale;
  const tl = gsap.timeline();

  tl.to(params, { referenceOpacity: 1, duration: 0.6 * scale, ease: "power2.out" }, 0);
  tl.to(params, { solidOpacity: 1, duration: 0.6 * scale, ease: "power2.out" }, 0.35 * scale);
  tl.to(params, { introOffset: 0, duration: total * .93, ease: "sine.inOut" }, .05 * scale);

  // 在时间轴结尾显式对齐稳定参数，避免浮点误差或残留属性
  tl.set(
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
    },
    total,
  );

  return tl;
}
