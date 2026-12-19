/**
 * 文件作用：可复用的纯数学工具函数。
 *
 * 职责：提供夹紧、插值、平滑区间与帧率无关阻尼，不依赖 React、DOM 或 Three.js。
 */

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const clamp01 = (value: number) => clamp(value, 0, 1);

export const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

/** 在 [edge0, edge1] 区间内把 x 平滑映射到 0 ~ 1。 */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** 帧率无关指数阻尼：lambda 越大收敛越快。 */
export function damp(current: number, target: number, lambda: number, delta: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * delta));
}

/** 缓入缓出三次曲线（0 ~ 1 输入）。 */
export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** 缓出三次曲线（0 ~ 1 输入）。 */
export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 3);
}
