import * as THREE from 'three'
import { TWO_PI, easeInOutCubic } from '../../../../engine/motion'
import type { PetalMotion } from '../PetalFrame'

export const singularity: PetalMotion = (p, frame) => {
  const { t } = frame
  let anyPetalInFlight = false
  // ---- MODE 5: SINGULARITY SUPERNOVA (1.70s) ----
  if (t < p.returnEnd) anyPetalInFlight = true

  if (t < p.detachStart) {
    p.scatterR = p.startR
    p.scatterY = p.startY
    p.scatterX = p.startX
    p.scatterZ = p.startZ
    p.orbitAngle = p.startOrbit
    p.yawOffset = p.startYaw
    p.flipAngle = p.startFlip
    p.scatterPitch = p.startPitch
    p.scatterRoll = p.startRoll
    p.petalScale = p.startScale
  } else if (t < p.detachEnd) {
    // Phase A: Gravitational spiral swallow into heart singularity (petalScale -> 0.02)
    const uIn = THREE.MathUtils.clamp((t - p.detachStart) / Math.max(0.01, p.detachEnd - p.detachStart), 0, 1)
    const eGrav = Math.pow(uIn, 1.9)
    p.scatterR = THREE.MathUtils.lerp(p.startR, p.targetR, eGrav)
    p.scatterY = THREE.MathUtils.lerp(p.startY, p.targetY, eGrav)
    p.scatterX = THREE.MathUtils.lerp(p.startX, 0, eGrav)
    p.scatterZ = THREE.MathUtils.lerp(p.startZ, 0, eGrav)
    p.orbitAngle = THREE.MathUtils.lerp(p.startOrbit, p.endOrbit, eGrav)
    p.yawOffset = THREE.MathUtils.lerp(p.startYaw, 0, eGrav)
    p.flipAngle = THREE.MathUtils.lerp(p.startFlip, 0, eGrav)
    p.scatterPitch = THREE.MathUtils.lerp(p.startPitch, p.targetPitch, eGrav)
    p.scatterRoll = THREE.MathUtils.lerp(p.startRoll, p.targetRoll, eGrav)
    p.petalScale = THREE.MathUtils.lerp(p.startScale, 0.02, Math.pow(uIn, 1.35))
  } else if (t < p.returnStart) {
    // Phase B: Compressed hidden inside singularity core — swap all 40 materials silently!
    p.scatterR = p.targetR
    p.scatterY = p.targetY
    p.scatterX = 0
    p.scatterZ = 0
    p.orbitAngle = TWO_PI * 0.75
    p.yawOffset = 0
    p.flipAngle = 0
    p.scatterPitch = p.targetPitch
    p.scatterRoll = p.targetRoll
    p.petalScale = 0.02
    if (p.pendingArchetype !== null && t >= p.flipStart) {
      p.currentArchetype = p.pendingArchetype
      p.pendingArchetype = null
      p.mesh.material = frame.materials.petals[p.currentArchetype]
    }
  } else if (t < p.returnEnd) {
    // Phase C: Supernova kaleidoscope origami bloom (petalScale 0.02 -> 1.12 -> 1.0)!
    if (p.pendingArchetype !== null) {
      p.currentArchetype = p.pendingArchetype
      p.pendingArchetype = null
      p.mesh.material = frame.materials.petals[p.currentArchetype]
    }
    if (!p.burstFlashed) {
      p.burstFlashed = true
      p.swapFlash = 1.0
      p.morphWave = 1.0
    }
    const uOut = THREE.MathUtils.clamp((t - p.returnStart) / Math.max(0.01, p.returnEnd - p.returnStart), 0, 1)
    const ePos = 1 - Math.pow(1 - uOut, 3.0)
    const burstArc = Math.sin(uOut * Math.PI) * (0.58 + p.spec.tierNorm * 0.42) * frame.morphRadiusScale
    p.scatterR = THREE.MathUtils.lerp(p.targetR, 0, ePos) + burstArc
    p.scatterY =
      THREE.MathUtils.lerp(p.targetY, 0, ePos) +
      Math.sin(uOut * Math.PI) * (0.34 - p.spec.tierNorm * 0.22) * frame.morphRadiusScale
    p.scatterX = 0
    p.scatterZ = 0
    p.orbitAngle = (1 - easeInOutCubic(uOut)) * TWO_PI * 0.75
    p.yawOffset = 0
    p.flipAngle = 0
    p.scatterPitch = THREE.MathUtils.lerp(p.targetPitch, 0, ePos) + Math.sin(uOut * Math.PI) * 0.24
    p.scatterRoll = THREE.MathUtils.lerp(p.targetRoll, 0, ePos)
    p.petalScale =
      uOut < 0.64
        ? THREE.MathUtils.lerp(0.02, 1.12, 1 - Math.pow(1 - uOut / 0.64, 3.0))
        : THREE.MathUtils.lerp(1.12, 1.0, easeInOutCubic((uOut - 0.64) / 0.36))
    if (!p.landTriggered && uOut >= 0.78) {
      p.landTriggered = true
      p.landImpulse = 0.92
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
      p.landImpulse = 0.92
    }
  }
  return anyPetalInFlight
}
