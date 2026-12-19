import * as THREE from 'three'
import { TWO_PI, easeInOutCubic, easeGravitySnap } from '../../../../engine/motion'
import type { PetalMotion } from '../PetalFrame'

export const riftFold: PetalMotion = (p, frame, fold) => {
  const { t } = frame
  let anyPetalInFlight = false
  // ---- MODE 8: DIMENSIONAL RIFT FOLD (1.65s · Dual Wings -> 180° Mirror Portal Flip -> Snap) ----
  if (t < p.returnEnd) anyPetalInFlight = true

  if (t < p.detachEnd) {
    // Phase A: Vertical rift opens & left/right wings unfold cleanly into ±X feathered arcs
    const uA = THREE.MathUtils.clamp(t / Math.max(0.01, p.detachEnd), 0, 1)
    const eA = 1 - Math.pow(1 - uA, 3.0)
    p.scatterR = THREE.MathUtils.lerp(p.startR, p.targetR, eA)
    p.scatterX = THREE.MathUtils.lerp(p.startX, p.targetX, eA)
    p.scatterY = THREE.MathUtils.lerp(p.startY, p.targetY, eA)
    p.scatterZ = THREE.MathUtils.lerp(p.startZ, p.targetZ, eA)
    p.orbitAngle = THREE.MathUtils.lerp(p.startOrbit, p.endOrbit, eA)
    p.yawOffset = THREE.MathUtils.lerp(p.startYaw, 0, eA)
    p.flipAngle =
      p.startFlip > 0.001 ? THREE.MathUtils.lerp(p.startFlip, TWO_PI, eA) : 0
    p.scatterPitch = THREE.MathUtils.lerp(p.startPitch, p.targetPitch, eA)
    p.scatterRoll = THREE.MathUtils.lerp(p.startRoll, p.targetRoll, eA)
    p.petalScale = THREE.MathUtils.lerp(p.startScale, 1.0, eA)
  } else if (t < fold.start) {
    // Poised full wing reveal right before 180° fold
    p.scatterR = p.targetR
    p.scatterX = p.targetX
    p.scatterY = p.targetY
    p.scatterZ = p.targetZ
    p.orbitAngle = 0
    p.yawOffset = 0
    p.flipAngle = 0
    p.scatterPitch = p.targetPitch
    p.scatterRoll = p.targetRoll
    p.petalScale = 1.0
  } else if (t < fold.end) {
    // Phase B: Both wings hinge 180° inward through the blazing x = 0 dimensional rift portal!
    p.scatterR = p.targetR
    p.scatterX = p.targetX * Math.cos(fold.angle)
    p.scatterZ = p.targetZ + Math.abs(p.targetX) * Math.sin(fold.angle) * 0.48
    p.scatterY = p.targetY
    p.orbitAngle = 0
    p.yawOffset = -p.wingSign * fold.angle
    p.scatterPitch = p.targetPitch
    p.scatterRoll = p.targetRoll * Math.cos(fold.angle)
    p.petalScale = 1.0

    // Page-turn wave swap radiating cleanly outward from central x=0 rift!
    if (t >= p.flipStart) {
      const uFlip = THREE.MathUtils.clamp((t - p.flipStart) / Math.max(0.01, p.flipEnd - p.flipStart), 0, 1)
      p.flipAngle = easeInOutCubic(uFlip) * Math.PI
      if (p.pendingArchetype !== null) {
        p.currentArchetype = p.pendingArchetype
        p.pendingArchetype = null
        p.mesh.material = frame.materials.petals[p.currentArchetype]
        p.morphWave = 1.0
        p.swapFlash = 1.0
      }
    }
  } else if (t < p.returnStart) {
    // Staggered brief mirror hold before portal slam-shut recall
    if (p.pendingArchetype !== null) {
      p.currentArchetype = p.pendingArchetype
      p.pendingArchetype = null
      p.mesh.material = frame.materials.petals[p.currentArchetype]
      p.morphWave = 1.0
      p.swapFlash = 1.0
    }
    p.scatterR = p.targetR
    p.scatterX = -p.targetX
    p.scatterZ = p.targetZ
    p.scatterY = p.targetY
    p.orbitAngle = 0
    p.yawOffset = -p.wingSign * Math.PI
    p.flipAngle = Math.PI
    p.scatterPitch = p.targetPitch
    p.scatterRoll = -p.targetRoll
    p.petalScale = 1.0
  } else if (t < p.returnEnd) {
    // Phase C: Portal snaps shut with diamond shockwave — mirrored wings lock back into crown!
    const u3 = THREE.MathUtils.clamp((t - p.returnStart) / Math.max(0.01, p.returnEnd - p.returnStart), 0, 1)
    const snap = easeGravitySnap(u3)
    const e3 = easeInOutCubic(u3)
    p.scatterR = p.targetR * (1 - snap)
    p.scatterX = -p.targetX * (1 - snap)
    p.scatterZ = p.targetZ * (1 - snap)
    p.scatterY = p.targetY * (1 - snap)
    p.orbitAngle = 0
    p.yawOffset = -p.wingSign * Math.PI * (1 - e3)
    p.flipAngle = THREE.MathUtils.lerp(Math.PI, TWO_PI, e3)
    p.scatterPitch = p.targetPitch * (1 - e3)
    p.scatterRoll = -p.targetRoll * (1 - e3)
    p.petalScale = 1.0
    if (!p.landTriggered && u3 >= 0.72) {
      p.landTriggered = true
      p.landImpulse = 1.0
    }
  } else {
    p.scatterR = 0
    p.scatterY = 0
    p.scatterX = 0
    p.scatterZ = 0
    p.orbitAngle = 0
    p.yawOffset = 0
    p.flipAngle = 0
    p.scatterPitch = 0
    p.scatterRoll = 0
    p.petalScale = 1.0
    if (!p.landTriggered) {
      p.landTriggered = true
      p.landImpulse = 1.0
    }
  }
  return anyPetalInFlight
}
