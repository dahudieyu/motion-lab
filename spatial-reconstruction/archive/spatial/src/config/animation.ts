/**
 * 文件作用：集中管理 V2 交互式空间重构实验的动画时间、默认参数与自转速度。
 *
 * 所有时间单位为秒；旋转速度单位为弧度 / 秒（rad/s）。
 * 调整整体动画节奏或默认滑杆值时优先修改此文件。
 */

export const ANIMATION_CONFIG = {
  /** 首次进入的短开场时长与跳过快捷过渡时长（秒）。 */
  introDuration: 3.8,
  introSkipDuration: 0.35,

  /** 任意状态 → 结构观测（重组）时长（秒）。 */
  observeDuration: 1.4,
  /** 实体 ↔ 点云过渡时长（秒）。 */
  particleDuration: 1.6,
  /** 进入扫描模式前的整理时长（秒）。 */
  scanPrepareDuration: 0.5,
  /** 默认扫描时长（秒），由扫描速度倍率调节。 */
  scanDuration: 4.6,
  /** 取消扫描重新开始前的整理时长（秒）。 */
  scanRescanPrepareDuration: 0.3,
  /** 扫描完成后扫描平面淡出时长（秒）。 */
  scanPlaneFadeOut: 0.25,
  /** 几何解构过渡时长（秒）。 */
  explodeDuration: 1.8,

  /** 相机平滑回到默认视角的时长（秒）。 */
  cameraResetDuration: 0.8,
  /** 结构观测中实体 / 线框交叉显现时长（秒）。 */
  wireframeDuration: 0.55,
  /** UI 面板切换参考时长（秒），对应 CSS 中的过渡时长。 */
  uiTransitionDuration: 0.25,

  /** 模型缓慢自转速度（rad/s）；0.034 约 74 秒转一圈。 */
  rotationSpeed: 0.034,

  /** 默认用户参数。 */
  defaultParticleSpread: 0.14,
  defaultExplosion: 0.72,
  defaultScanSpeed: 1,
  /** 扫描速度滑杆范围与步进（倍率）。 */
  scanSpeedMin: 0.5,
  scanSpeedMax: 2,
  scanSpeedStep: 0.1,

  /** 扫描进度同步到 React UI 的最小间隔（毫秒），避免每帧重渲染。 */
  scanProgressReportIntervalMs: 70,
} as const;
