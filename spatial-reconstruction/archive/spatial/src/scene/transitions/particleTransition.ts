/**
 * 文件作用：任意状态 → 粒子解析（点云）的过渡动画。
 *
 * 时间编排（按总时长 1.6 秒的比例）：
 * - 0–0.25s：表面局部出现采样点，并整理掉不属于粒子模式的元素。
 * - 0.25–0.85s：实体材质退场，粒子沿法线与固定轨迹向外扩散。
 * - 0.85–1.6s：粒子收束到点云轮廓，达到用户设定的扩散度。
 */

import gsap from "gsap";
import { ANIMATION_CONFIG } from "@/config/animation";
import type { SceneParams } from "@/types/spatial";

export type ParticleTransitionOptions = {
  /** 用户当前的点云扩散度设置 0 ~ 1。 */
  spread: number;
  reducedMotion: boolean;
};

export function buildParticleTransition(
  params: SceneParams,
  options: ParticleTransitionOptions,
): gsap.core.Timeline {
  const scale = options.reducedMotion ? 0.05 : 1;
  const duration = ANIMATION_CONFIG.particleDuration * scale;
  const tl = gsap.timeline();

  // 先向外扩散过头一些，再收束到目标扩散度，使粒子运动更有呼吸感
  const overshoot = Math.min(1, Math.max(options.spread + 0.24, 0.56));

  // 第 1 阶段：整理场景 + 表面采样点出现
  tl.to(
    params,
    { introOffset: 0, referenceOpacity: 1, duration: duration * 0.2, ease: "power2.out" },
    0,
  );
  tl.to(
    params,
    {
      scanMask: 0,
      scanPlaneOpacity: 0,
      locatorOpacity: 0,
      wireOpacity: 0,
      duration: duration * 0.22,
      ease: "power2.inOut",
    },
    0,
  );
  tl.to(params, { scanReveal: 1, duration: duration * 0.15, ease: "none" }, 0);
  tl.to(
    params,
    { explodeAmount: 0, cameraDistanceMix: 0, duration: duration * 0.35, ease: "power3.inOut" },
    0,
  );
  tl.to(params, { solidOpacity: 1, duration: duration * 0.12, ease: "power1.out" }, 0);
  tl.to(params, { pointOpacity: 0.58, duration: duration * 0.16, ease: "power2.out" }, 0);

  // 第 2 阶段：实体消隐，粒子沿固定方向扩散
  tl.to(
    params,
    { solidOpacity: 0, duration: duration * 0.38, ease: "power2.inOut" },
    duration * 0.16,
  );
  tl.to(
    params,
    { pointSpread: overshoot, duration: duration * 0.38, ease: "power2.out" },
    duration * 0.16,
  );

  // 第 3 阶段：粒子收束成清晰可辨的点云轮廓
  tl.to(
    params,
    { pointOpacity: 1, duration: duration * 0.34, ease: "power1.out" },
    duration * 0.54,
  );
  tl.to(
    params,
    { pointSpread: options.spread, duration: duration * 0.46, ease: "power3.inOut" },
    duration * 0.54,
  );

  tl.set(
    params,
    {
      introOffset: 0,
      referenceOpacity: 1,
      solidOpacity: 0,
      wireOpacity: 0,
      pointOpacity: 1,
      pointSpread: options.spread,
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
