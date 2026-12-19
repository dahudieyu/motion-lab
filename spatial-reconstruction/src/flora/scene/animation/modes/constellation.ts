import * as THREE from 'three'
import { TWO_PI, easeInOutCubic, easeGravitySnap } from '../../../../engine/motion'
import type { PetalMotion } from '../PetalFrame'

export const constellation: PetalMotion = (p, frame) => {
  const { constOrbit, t } = frame
  let anyPetalInFlight = false
  // ---- MODE 6: CHRONO LATTICE CONSTELLATION (1.75s) ----
  if (t < p.returnEnd) anyPetalInFlight = true

  if (t < p.detachStart) {
    p.scatterR = p.startR
    p.scatterY = p.startY
    p.scatterX = p.startX
    p.scatterZ = p.startZ
    p.orbitAngle = p.startOrbit
    p.yawOffset = p.startYaw
    p.scatterPitch = p.startPitch
    p.scatterRoll = p.startRoll
    p.petalScale = p.startScale
  } else if (t < p.detachEnd) {
    // Phase A: Crisp straight-line deployment onto the 40 Fibonacci sphere anchors
    const uA = THREE.MathUtils.clamp((t - p.detachStart) / Math.max(0.01, p.detachEnd - p.detachStart), 0, 1)
    const eA = 1 - Math.pow(1 - uA, 3.2)
    p.scatterR = THREE.MathUtils.lerp(p.startR, p.targetR, eA)
    p.scatterY = THREE.MathUtils.lerp(p.startY, p.targetY, eA)
    p.scatterX = THREE.MathUtils.lerp(p.startX, 0, eA)
    p.scatterZ = THREE.MathUtils.lerp(p.startZ, 0, eA)
    p.orbitAngle = THREE.MathUtils.lerp(p.startOrbit, p.endOrbit, eA)
    p.yawOffset = THREE.MathUtils.lerp(p.startYaw, 0, eA)
    p.scatterPitch = THREE.MathUtils.lerp(p.startPitch, p.targetPitch, eA)
    p.scatterRoll = THREE.MathUtils.lerp(p.startRoll, 0, eA)
    p.petalScale = THREE.MathUtils.lerp(p.startScale, 1.0, eA)
  } else if (t < p.returnStart) {
    // Phase B: Poised at exact Fibonacci lattice node orbiting locked with constellation cage
    p.scatterR = p.targetR
    p.scatterY = p.targetY
    p.scatterX = 0
    p.scatterZ = 0
    p.orbitAngle = constOrbit
    p.yawOffset = 0
    p.scatterPitch = p.targetPitch
    p.scatterRoll = 0
    p.petalScale = 1.0
  } else if (t < p.returnEnd) {
    // Phase C: Precision inner-to-outer straight-line magnetic return
    const u3 = THREE.MathUtils.clamp((t - p.returnStart) / Math.max(0.01, p.returnEnd - p.returnStart), 0, 1)
    const snap = easeGravitySnap(u3)
    const e3 = easeInOutCubic(u3)
    p.scatterR = p.targetR * (1 - snap)
    p.scatterY = p.targetY * (1 - snap)
    p.scatterX = 0
    p.scatterZ = 0
    p.orbitAngle = constOrbit * (1 - e3)
    p.yawOffset = 0
    p.scatterPitch = p.targetPitch * (1 - e3)
    p.scatterRoll = 0
    p.petalScale = 1.0
    if (!p.landTriggered && u3 >= 0.78) {
      p.landTriggered = true
      p.landImpulse = 0.96
    }
  } else {
    p.scatterR = 0
    p.scatterY = 0
    p.scatterX = 0
    p.scatterZ = 0
    p.orbitAngle = 0
    p.yawOffset = 0
    p.scatterPitch = 0
    p.scatterRoll = 0
    p.petalScale = 1.0
    if (!p.landTriggered) {
      p.landTriggered = true
      p.landImpulse = 0.96
    }
  }

  // Sharp 180° self-spin & material swap the exact instant meridian aurora crosses node longitude
  if (t < p.flipStart) {
    p.flipAngle =
      p.startFlip > 0.001
        ? THREE.MathUtils.lerp(p.startFlip, TWO_PI, easeInOutCubic(THREE.MathUtils.clamp(t / Math.max(0.01, p.flipStart), 0, 1)))
        : 0
  } else if (t < p.flipEnd) {
    const uFlip = (t - p.flipStart) / Math.max(0.01, p.flipEnd - p.flipStart)
    p.flipAngle = easeInOutCubic(uFlip) * Math.PI
    if (p.pendingArchetype !== null && uFlip >= 0.5) {
      p.currentArchetype = p.pendingArchetype
      p.pendingArchetype = null
      p.mesh.material = frame.materials.petals[p.currentArchetype]
      p.morphWave = 1.0
      p.swapFlash = 1.0
    }
  } else if (t < p.returnStart) {
    if (p.pendingArchetype !== null) {
      p.currentArchetype = p.pendingArchetype
      p.pendingArchetype = null
      p.mesh.material = frame.materials.petals[p.currentArchetype]
      p.morphWave = 1.0
      p.swapFlash = 1.0
    }
    p.flipAngle = Math.PI
  } else if (t < p.returnEnd) {
    const u3 = THREE.MathUtils.clamp((t - p.returnStart) / Math.max(0.01, p.returnEnd - p.returnStart), 0, 1)
    p.flipAngle = THREE.MathUtils.lerp(Math.PI, TWO_PI, easeInOutCubic(u3))
  } else {
    p.flipAngle = 0
  }
  return anyPetalInFlight
}
