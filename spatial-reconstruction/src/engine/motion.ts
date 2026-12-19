export const TWO_PI = Math.PI * 2
export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

export function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
}

export function normalizeSignedAngle(a: number): number {
  let out = ((a % TWO_PI) + TWO_PI) % TWO_PI
  if (out > Math.PI) out -= TWO_PI
  return out
}

/**
 * Snappy gravitational pull into a crisp spring-damped BackOut lock-in (subtle ~2.5% magnetic overshoot).
 */
export function easeGravitySnap(u: number): number {
  if (u <= 0) return 0
  if (u >= 1) return 1
  if (u < 0.5) {
    return 4 * u * u * u
  }
  const c1 = 1.18
  const c3 = c1 + 1
  const k = (u - 0.5) * 2
  const back = 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2)
  return 0.5 + 0.5 * back
}
