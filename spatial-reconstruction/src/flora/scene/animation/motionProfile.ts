import * as THREE from 'three'
import { easeInOutCubic, easeInOutQuad } from '../../../engine/motion'
import type { TransitionMode } from '../../types/flora'

export const BASE_FOV = 38
export const BASE_MODE_DURATIONS: Record<TransitionMode, number> = {
  orbital: 1.65,
  phase_burn: 1.5,
  laser_print: 1.6,
  counter_vortex: 1.55,
  singularity: 1.7,
  constellation: 1.75,
  cascade: 1.75,
  rift_fold: 1.65,
}
export const SHUFFLE_MODE_DURATIONS: Record<TransitionMode, number> = {
  orbital: 1.15,
  phase_burn: 1.25,
  laser_print: 1.32,
  counter_vortex: 1.28,
  singularity: 1.35,
  constellation: 1.4,
  cascade: 1.4,
  rift_fold: 1.32,
}

/**
 * Mode-specific cinematic Dolly-Zoom FOV optical breathing curve for all 8 transitions.
 */
export function evaluateModeFov(mode: TransitionMode, m: number, amp: number): number {
  if (m <= 0 || m >= 1) return BASE_FOV

  if (mode === 'orbital') {
    // 38 -> 37.2 -> 44.5 -> 43.2 -> 36.5 -> 38
    if (m < 0.14) return BASE_FOV - 0.8 * amp * easeInOutCubic(m / 0.14)
    if (m < 0.42) {
      const t = 1 - Math.pow(1 - (m - 0.14) / 0.28, 2.6)
      return THREE.MathUtils.lerp(BASE_FOV - 0.8 * amp, BASE_FOV + 6.5 * amp, t)
    }
    if (m < 0.62) {
      return THREE.MathUtils.lerp(
        BASE_FOV + 6.5 * amp,
        BASE_FOV + 5.2 * amp,
        easeInOutCubic((m - 0.42) / 0.2),
      )
    }
    if (m < 0.84) {
      return THREE.MathUtils.lerp(
        BASE_FOV + 5.2 * amp,
        BASE_FOV - 1.5 * amp,
        easeInOutCubic((m - 0.62) / 0.22),
      )
    }
    return THREE.MathUtils.lerp(BASE_FOV - 1.5 * amp, BASE_FOV, easeInOutCubic((m - 0.84) / 0.16))
  }

  if (mode === 'phase_burn') {
    // 38 -> 36.8 (core charge) -> 42.5 (shell wave climax) -> 38
    if (m < 0.14) return BASE_FOV - 1.2 * amp * easeInOutCubic(m / 0.14)
    if (m < 0.52) {
      return THREE.MathUtils.lerp(
        BASE_FOV - 1.2 * amp,
        BASE_FOV + 4.5 * amp,
        easeInOutCubic((m - 0.14) / 0.38),
      )
    }
    return THREE.MathUtils.lerp(BASE_FOV + 4.5 * amp, BASE_FOV, easeInOutCubic((m - 0.52) / 0.48))
  }

  if (mode === 'laser_print') {
    // 38 -> 41.5 (upward dissolve scan) -> hold apex -> 37.2 (print settle) -> 38
    if (m < 0.4) return THREE.MathUtils.lerp(BASE_FOV, BASE_FOV + 3.5 * amp, easeInOutCubic(m / 0.4))
    if (m < 0.55) return BASE_FOV + 3.5 * amp
    if (m < 0.88) {
      return THREE.MathUtils.lerp(
        BASE_FOV + 3.5 * amp,
        BASE_FOV - 0.8 * amp,
        easeInOutCubic((m - 0.55) / 0.33),
      )
    }
    return THREE.MathUtils.lerp(BASE_FOV - 0.8 * amp, BASE_FOV, easeInOutCubic((m - 0.88) / 0.12))
  }

  if (mode === 'counter_vortex') {
    // 38 -> 43.8 (armillary spread) -> 36.4 (3rd magnetic snap) -> 38
    if (m < 0.44) return THREE.MathUtils.lerp(BASE_FOV, BASE_FOV + 5.8 * amp, easeInOutCubic(m / 0.44))
    if (m < 0.6) {
      return THREE.MathUtils.lerp(
        BASE_FOV + 5.8 * amp,
        BASE_FOV + 4.6 * amp,
        easeInOutCubic((m - 0.44) / 0.16),
      )
    }
    if (m < 0.84) {
      return THREE.MathUtils.lerp(
        BASE_FOV + 4.6 * amp,
        BASE_FOV - 1.6 * amp,
        easeInOutCubic((m - 0.6) / 0.24),
      )
    }
    return THREE.MathUtils.lerp(BASE_FOV - 1.6 * amp, BASE_FOV, easeInOutCubic((m - 0.84) / 0.16))
  }

  if (mode === 'singularity') {
    // 38 -> 29.5 (gravitational swallow compression) -> 47.5 (supernova blast!) -> 38
    const compressed = BASE_FOV - 8.5 * amp
    const blast = BASE_FOV + 9.5 * amp
    if (m < 0.365) {
      const u = m / 0.365
      return THREE.MathUtils.lerp(BASE_FOV, compressed, easeInOutCubic(u))
    }
    if (m < 0.459) {
      const u = (m - 0.365) / 0.094
      return THREE.MathUtils.lerp(compressed, compressed - 0.6 * amp, easeInOutQuad(u))
    }
    if (m < 0.65) {
      const u = (m - 0.459) / 0.191
      return THREE.MathUtils.lerp(compressed - 0.6 * amp, blast, 1 - Math.pow(1 - u, 3.0))
    }
    return THREE.MathUtils.lerp(blast, BASE_FOV, easeInOutCubic((m - 0.65) / 0.35))
  }

  if (mode === 'constellation') {
    // 38 -> 45.5 (grand geodesic lattice panorama) -> 44.8 -> 38
    const wide = BASE_FOV + 7.5 * amp
    if (m < 0.3) return THREE.MathUtils.lerp(BASE_FOV, wide, 1 - Math.pow(1 - m / 0.3, 2.8))
    if (m < 0.62) return THREE.MathUtils.lerp(wide, wide - 0.6 * amp, easeInOutCubic((m - 0.3) / 0.32))
    return THREE.MathUtils.lerp(wide - 0.6 * amp, BASE_FOV, easeInOutCubic((m - 0.62) / 0.38))
  }

  if (mode === 'cascade') {
    // 38 -> 42.0 (blossom rain drift) -> 37.2 (reverse waterfall bloom) -> 38
    const drift = BASE_FOV + 4.0 * amp
    const settle = BASE_FOV - 0.8 * amp
    if (m < 0.39) return THREE.MathUtils.lerp(BASE_FOV, drift, easeInOutCubic(m / 0.39))
    if (m < 0.86) return THREE.MathUtils.lerp(drift, settle, easeInOutCubic((m - 0.39) / 0.47))
    return THREE.MathUtils.lerp(settle, BASE_FOV, easeInOutCubic((m - 0.86) / 0.14))
  }

  // rift_fold: 38 -> 44.0 (wings open) -> 43.2 (mirror flip) -> 36.6 (portal snap) -> 38
  const wingsFov = BASE_FOV + 6.0 * amp
  const snapFov = BASE_FOV - 1.4 * amp
  if (m < 0.32) return THREE.MathUtils.lerp(BASE_FOV, wingsFov, easeInOutCubic(m / 0.32))
  if (m < 0.64) return THREE.MathUtils.lerp(wingsFov, wingsFov - 0.8 * amp, easeInOutCubic((m - 0.32) / 0.32))
  if (m < 0.86) return THREE.MathUtils.lerp(wingsFov - 0.8 * amp, snapFov, easeInOutCubic((m - 0.64) / 0.22))
  return THREE.MathUtils.lerp(snapFov, BASE_FOV, easeInOutCubic((m - 0.86) / 0.14))
}
