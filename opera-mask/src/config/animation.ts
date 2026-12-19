/**
 * 文件作用：千面 · 戏曲面具动画的时间与速度配置。
 * 时间单位：秒；旋转速度单位：弧度 / 秒。
 */

export const ANIMATION_CONFIG = {
  /** 入戏开场总时长。 */
  introDuration: 2.8,
  /** 开场时面具从侧向转到正面的起始角度（弧度）。 */
  introSpin: -0.95,
  /** 一次完整变脸（旋转 + 换相 + 粒子爆发）的时长。 */
  faceChangeDuration: 0.95,
  /** 描金开关过渡时长。 */
  gildDuration: 0.65,
  /** 减少动态偏好下的过渡时长缩放比例。 */
  reducedScale: 0.08,
  /** 巡演模式下每次变脸之间的停留时间（毫秒）。 */
  autoPlayHoldMs: 3200,
  /** 自转速度（弧度 / 秒），约 40 秒一圈；默认关闭，由用户主动开启。 */
  autoRotateSpeed: 0.16,
  /** 重置视角平滑时长。 */
  cameraResetDuration: 0.85,
} as const;
