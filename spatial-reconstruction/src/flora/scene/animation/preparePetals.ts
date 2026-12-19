import { FIBONACCI_LATTICE_RADIUS } from '../effects/shockwaveEffect'
import * as THREE from 'three'
import { TWO_PI, normalizeSignedAngle } from '../../../engine/motion'
import type { MaterialArchetype, TransitionMode } from '../../types/flora'
import type { PetalNode } from '../geometry/FlowerModel'

export function preparePetals(
  petals: PetalNode[],
  bloomCurrent: number,
  mode: TransitionMode,
  timeScale: number,
  radiusScale: number,
  resolveArchetype: (petal: PetalNode, index: number) => MaterialArchetype,
): void {
  const maxIdx = Math.max(1, petals.length - 1)

  for (let i = 0; i < petals.length; i++) {
    const p = petals[i]
    const idxNorm = i / maxIdx
    const tierNorm = p.spec.tierNorm

    // Seamless full-3D live-state snapshot (zero discontinuity if interrupted from ANY mode!)
    const normOrbit = ((p.orbitAngle % TWO_PI) + TWO_PI) % TWO_PI
    const normFlip = ((p.flipAngle % TWO_PI) + TWO_PI) % TWO_PI
    const normYaw = normalizeSignedAngle(p.yawOffset)
    p.orbitAngle = normOrbit
    p.flipAngle = normFlip
    p.yawOffset = normYaw

    p.startR = p.scatterR
    p.startY = p.scatterY
    p.startX = p.scatterX
    p.startZ = p.scatterZ
    p.startOrbit = normOrbit
    p.startYaw = normYaw
    p.startFlip = normFlip
    p.startPitch = p.scatterPitch
    p.startRoll = p.scatterRoll
    p.startScale = p.petalScale
    p.scanLifted = false
    p.burstFlashed = false
    p.landTriggered = false
    p.landAmp = mode === 'phase_burn' ? 1.45 : 1.0
    p.pendingArchetype = resolveArchetype(p, i)

    const restTilt = THREE.MathUtils.lerp(p.spec.closedTilt, p.spec.openTilt, bloomCurrent)
    p.petalPrintY = THREE.MathUtils.clamp(
      0.36 + p.spec.yOffset + Math.cos(restTilt) * p.spec.length * 0.56 + (1 - tierNorm) * 0.35,
      -0.15,
      1.95,
    )
    p.petalDist = THREE.MathUtils.lerp(0.35, 2.8, idxNorm * 0.72 + tierNorm * 0.28)
    p.targetX = 0
    p.targetZ = 0

    if (mode === 'orbital') {
      p.endOrbit = normOrbit > Math.PI * 0.85 ? TWO_PI * 2 : TWO_PI
      const jitterR = Math.sin(p.spec.seed * 19.3 + i * 2.17) * 0.5 + 0.5
      const innerR = 1.35 + jitterR * 0.72
      const outerR = 2.2 + jitterR * 0.98
      p.targetR = THREE.MathUtils.lerp(innerR, outerR, tierNorm) * radiusScale

      const waveY = Math.sin(p.spec.angle * 2.0 + tierNorm * 2.6 + i * 0.18)
      const rawY = THREE.MathUtils.lerp(0.86, -0.14, tierNorm) + waveY * (0.28 + tierNorm * 0.24)
      p.targetY = THREE.MathUtils.clamp(rawY, -0.55, 1.25) * radiusScale

      p.targetPitch =
        THREE.MathUtils.lerp(-0.42, -0.18, tierNorm) + Math.cos(p.spec.angle * 2.0 + i) * 0.16
      p.targetRoll = Math.sin(p.spec.angle * 3.0 + p.spec.seed * 6.0) * 0.36

      p.detachStart = (0.18 + idxNorm * 0.14) * timeScale
      p.detachEnd = (0.58 + idxNorm * 0.14) * timeScale
      p.flipStart = (0.5 + i * 0.0102) * timeScale
      p.flipEnd = p.flipStart + 0.24 * timeScale
      p.returnStart = (0.94 + idxNorm * 0.14) * timeScale
      p.returnEnd = (1.44 + idxNorm * 0.21) * timeScale
    } else if (mode === 'counter_vortex') {
      const tg = p.armillaryTier
      if (tg === 0) {
        p.targetY = 0.95 * radiusScale
        p.targetR = 0.38 * radiusScale
        p.endOrbit = TWO_PI + (normOrbit > Math.PI ? TWO_PI : 0)
        p.flipStart = 0.41 * timeScale
        p.flipEnd = 0.63 * timeScale
        p.returnStart = 0.78 * timeScale
        p.returnEnd = 1.12 * timeScale
      } else if (tg === 1) {
        p.targetY = 0.1 * radiusScale
        p.targetR = 0.72 * radiusScale
        p.endOrbit = -TWO_PI + (normOrbit > Math.PI ? TWO_PI : 0)
        p.flipStart = 0.51 * timeScale
        p.flipEnd = 0.73 * timeScale
        p.returnStart = 0.9 * timeScale
        p.returnEnd = 1.24 * timeScale
      } else {
        p.targetY = -0.58 * radiusScale
        p.targetR = 0.92 * radiusScale
        p.endOrbit = TWO_PI + (normOrbit > Math.PI ? TWO_PI : 0)
        p.flipStart = 0.61 * timeScale
        p.flipEnd = 0.83 * timeScale
        p.returnStart = 1.02 * timeScale
        p.returnEnd = 1.38 * timeScale
      }
      p.targetPitch = tg === 0 ? -0.18 : tg === 1 ? 0.06 : 0.2
      p.targetRoll = (tg === 1 ? -1 : 1) * 0.22
      p.detachStart = 0.0
      p.detachEnd = 0.46 * timeScale
    } else if (mode === 'singularity') {
      // Outer petals pulled into event horizon first; inner petals burst out first on supernova!
      p.endOrbit = normOrbit + TWO_PI * 1.15
      p.targetR = -p.spec.radius
      p.targetY = 0.19 - p.spec.yOffset
      p.targetPitch = -0.78
      p.targetRoll = 0.92
      p.detachStart = (1 - idxNorm) * 0.12 * timeScale
      p.detachEnd = (0.44 + (1 - idxNorm) * 0.16) * timeScale
      p.flipStart = 0.66 * timeScale
      p.flipEnd = 0.78 * timeScale
      p.returnStart = (0.78 + idxNorm * 0.1) * timeScale
      p.returnEnd = (1.38 + idxNorm * 0.3) * timeScale
    } else if (mode === 'constellation') {
      // Straight-line fly-out onto 40 Golden-Fibonacci sphere lattice vertices (radius 2.85)
      const R = FIBONACCI_LATTICE_RADIUS * radiusScale
      const node = p.latticeNode
      p.endOrbit = normOrbit > Math.PI ? TWO_PI : 0
      p.targetR = node.ringR * R - p.spec.radius
      p.targetY = 0.19 + node.yNorm * R - p.spec.yOffset
      const outwardPolar = Math.acos(THREE.MathUtils.clamp(node.yNorm, -1, 1))
      p.targetPitch = outwardPolar - restTilt
      p.targetRoll = 0
      p.detachStart = idxNorm * 0.05 * timeScale
      p.detachEnd = (0.44 + idxNorm * 0.08) * timeScale
      p.flipStart = (0.52 + node.lonNorm * 0.52) * timeScale
      p.flipEnd = p.flipStart + 0.14 * timeScale
      p.returnStart = (1.08 + idxNorm * 0.14) * timeScale
      p.returnEnd = (1.48 + idxNorm * 0.25) * timeScale
    } else if (mode === 'cascade') {
      // Outer petals drift down first in diagonal crosswind; inner petals spiral up first in reverse waterfall
      const windA = Math.sin(p.spec.seed * 17.3 + i * 2.1) * 0.5 + 0.5
      const windB = Math.cos(p.spec.seed * 23.1 + i * 1.7) * 0.5 + 0.5
      p.endOrbit = normOrbit > Math.PI ? TWO_PI : 0
      p.targetR = -p.spec.radius
      p.targetX = (Math.sin(p.spec.angle) * (0.45 + tierNorm * 0.85) + 0.8 + windA * 1.15) * radiusScale
      p.targetZ = (Math.cos(p.spec.angle) * (0.45 + tierNorm * 0.85) - 0.35 + (windB - 0.5) * 1.05) * radiusScale
      p.targetY = p.cascadeDropY - p.spec.yOffset
      p.targetPitch = 0.62
      p.targetRoll = (windA - 0.5) * 1.1
      p.detachStart = (1 - idxNorm) * 0.14 * timeScale
      p.detachEnd = (0.52 + (1 - idxNorm) * 0.16) * timeScale
      p.flipStart = 0.69 * timeScale
      p.flipEnd = 0.76 * timeScale
      p.returnStart = (0.76 + idxNorm * 0.16) * timeScale
      p.returnEnd = (1.46 + idxNorm * 0.28) * timeScale
    } else if (mode === 'rift_fold') {
      // Symmetric Left (-X) & Right (+X) sculpted feathered wings spanning ±1.4 .. ±2.8
      p.endOrbit = normOrbit > Math.PI ? TWO_PI : 0
      p.targetR = -p.spec.radius
      p.targetX = p.wingSign * THREE.MathUtils.lerp(1.4, 2.8, 0.22 * idxNorm + 0.78 * tierNorm) * radiusScale
      p.targetY =
        (0.62 - tierNorm * 0.92 + Math.cos(p.spec.angle * 2.0) * 0.3) * radiusScale - p.spec.yOffset
      p.targetZ =
        Math.cos(p.spec.angle) * (0.42 + tierNorm * 0.55) * radiusScale - Math.abs(p.targetX) * 0.14
      p.targetPitch = -0.22 + tierNorm * 0.18
      p.targetRoll = -p.wingSign * (0.4 + tierNorm * 0.24)
      const axisDistNorm = THREE.MathUtils.clamp(
        (Math.abs(p.targetX) / Math.max(0.2, radiusScale) - 1.4) / 1.4,
        0,
        1,
      )
      p.detachStart = 0.0
      p.detachEnd = (0.48 + axisDistNorm * 0.06) * timeScale
      p.flipStart = (0.64 + axisDistNorm * 0.16) * timeScale
      p.flipEnd = p.flipStart + 0.16 * timeScale
      p.returnStart = (1.06 + (1 - axisDistNorm) * 0.08) * timeScale
      p.returnEnd = (1.48 + axisDistNorm * 0.16) * timeScale
    } else {
      // phase_burn & laser_print: smoothly unwind any lingering spatial offset back to resting crown
      p.endOrbit = normOrbit > Math.PI ? TWO_PI : 0
      p.targetR = 0
      p.targetY = 0
      p.targetPitch = 0
      p.targetRoll = 0
    }
  }
}
