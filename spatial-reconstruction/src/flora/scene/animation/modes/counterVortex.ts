import * as THREE from 'three'
import { TWO_PI, easeInOutCubic, easeGravitySnap } from '../../../../engine/motion'
import type { PetalMotion } from '../PetalFrame'

const armillaryEchoHeights: [number, number, number] = [0.92, 0.08, -0.58]

export const counterVortex: PetalMotion = (p, frame) => {
  const { t, timeScale } = frame
  let anyPetalInFlight = false
  // ---- MODE 4: ARMILLARY COUNTER-VORTEX (1.55s) ----
  if (t < p.returnEnd) anyPetalInFlight = true

  const uw = 1 - Math.pow(1 - THREE.MathUtils.clamp(t / Math.max(0.05, p.detachEnd), 0, 1), 3)
  p.scatterX = THREE.MathUtils.lerp(p.startX, 0, uw)
  p.scatterZ = THREE.MathUtils.lerp(p.startZ, 0, uw)
  p.yawOffset = THREE.MathUtils.lerp(p.startYaw, 0, uw)
  p.petalScale = THREE.MathUtils.lerp(p.startScale, 1.0, uw)

  if (t < p.detachEnd) {
    const eA = 1 - Math.pow(1 - t / Math.max(0.01, p.detachEnd), 3)
    p.scatterR = THREE.MathUtils.lerp(p.startR, p.targetR, eA)
    p.scatterY = THREE.MathUtils.lerp(p.startY, p.targetY, eA)
    p.scatterPitch = THREE.MathUtils.lerp(p.startPitch, p.targetPitch, eA)
    p.scatterRoll = THREE.MathUtils.lerp(p.startRoll, p.targetRoll, eA)
  } else if (t < p.returnStart) {
    p.scatterR = p.targetR
    p.scatterY = p.targetY + Math.sin(frame.elapsed * 4.5 + p.armillaryTier * 2.1) * 0.025
    p.scatterPitch = p.targetPitch
    p.scatterRoll = p.targetRoll
  } else if (t < p.returnEnd) {
    const u3 = (t - p.returnStart) / Math.max(0.01, p.returnEnd - p.returnStart)
    const snap = easeGravitySnap(u3)
    p.scatterR = Math.max(-p.spec.radius * 0.25, p.targetR * (1 - snap))
    p.scatterY = p.targetY * (1 - snap)
    p.scatterPitch = p.targetPitch * (1 - easeInOutCubic(u3))
    p.scatterRoll = p.targetRoll * (1 - easeInOutCubic(u3))

    if (!p.landTriggered && u3 >= 0.48) {
      p.landTriggered = true
      p.landImpulse = 1.0
      if (!frame.armillaryEchoFired[p.armillaryTier]) {
        frame.armillaryEchoFired[p.armillaryTier] = true
        frame.shockwave.triggerArmillaryEcho(armillaryEchoHeights[p.armillaryTier])
      }
    }
  } else {
    p.scatterR = 0
    p.scatterY = 0
    p.scatterPitch = 0
    p.scatterRoll = 0
    if (!p.landTriggered) {
      p.landTriggered = true
      p.landImpulse = 1.0
    }
  }

  if (t < 0.86 * timeScale) {
    const spinE = easeInOutCubic(t / (0.86 * timeScale))
    p.orbitAngle = THREE.MathUtils.lerp(p.startOrbit, p.endOrbit, spinE)
  } else {
    p.orbitAngle = 0
  }

  if (t < p.flipStart) {
    p.flipAngle =
      p.startFlip > 0.001
        ? THREE.MathUtils.lerp(p.startFlip, TWO_PI, easeInOutCubic(THREE.MathUtils.clamp(t / Math.max(0.01, p.flipStart), 0, 1)))
        : 0
  } else if (t < p.flipEnd) {
    const uFlip = (t - p.flipStart) / Math.max(0.01, p.flipEnd - p.flipStart)
    p.flipAngle = easeInOutCubic(uFlip) * TWO_PI
    if (p.pendingArchetype !== null && uFlip >= 0.5) {
      p.currentArchetype = p.pendingArchetype
      p.pendingArchetype = null
      p.mesh.material = frame.materials.petals[p.currentArchetype]
      p.morphWave = 1.0
      p.swapFlash = 1.0
    }
  } else {
    if (p.pendingArchetype !== null) {
      p.currentArchetype = p.pendingArchetype
      p.pendingArchetype = null
      p.mesh.material = frame.materials.petals[p.currentArchetype]
      p.morphWave = 1.0
      p.swapFlash = 1.0
    }
    p.flipAngle = 0
  }
  return anyPetalInFlight
}
