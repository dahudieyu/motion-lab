import * as THREE from 'three'
import { TWO_PI, easeInOutCubic, easeGravitySnap } from '../../../../engine/motion'
import type { PetalMotion } from '../PetalFrame'

export const orbital: PetalMotion = (p, frame) => {
  const { t } = frame
  let anyPetalInFlight = false
  // ---- MODE 1: ORBITAL VORTEX (1.65s / 1.15s shuffle) ----
  if (t < p.returnEnd) anyPetalInFlight = true

  const uw = 1 - Math.pow(1 - THREE.MathUtils.clamp(t / Math.max(0.05, p.detachEnd), 0, 1), 3)
  p.scatterX = THREE.MathUtils.lerp(p.startX, 0, uw)
  p.scatterZ = THREE.MathUtils.lerp(p.startZ, 0, uw)
  p.yawOffset = THREE.MathUtils.lerp(p.startYaw, 0, uw)
  p.petalScale = THREE.MathUtils.lerp(p.startScale, 1.0, uw)

  const midR = p.startR * 0.72
  const midY = p.startY * 0.78
  const midPitch = p.startPitch * 0.7
  const midRoll = p.startRoll * 0.7

  if (t < p.detachStart) {
    const e0 = easeInOutCubic(THREE.MathUtils.clamp(t / Math.max(0.01, p.detachStart), 0, 1))
    p.scatterR = THREE.MathUtils.lerp(p.startR, midR, e0)
    p.scatterY = THREE.MathUtils.lerp(p.startY, midY, e0)
    p.scatterPitch = THREE.MathUtils.lerp(p.startPitch, midPitch, e0)
    p.scatterRoll = THREE.MathUtils.lerp(p.startRoll, midRoll, e0)
  } else if (t < p.detachEnd) {
    const u1 = (t - p.detachStart) / Math.max(0.01, p.detachEnd - p.detachStart)
    const e1 = 1 - Math.pow(1 - u1, 3)
    p.scatterR = THREE.MathUtils.lerp(midR, p.targetR, e1)
    p.scatterY = THREE.MathUtils.lerp(midY, p.targetY, e1)
    p.scatterPitch = THREE.MathUtils.lerp(midPitch, p.targetPitch, e1)
    p.scatterRoll = THREE.MathUtils.lerp(midRoll, p.targetRoll, e1)
  } else if (t < p.returnStart) {
    const hoverU = (t - p.detachEnd) / Math.max(0.01, p.returnStart - p.detachEnd)
    const hoverEnv = Math.sin(hoverU * Math.PI)
    p.scatterR = p.targetR + hoverEnv * 0.08 * frame.morphRadiusScale
    p.scatterY = p.targetY + Math.sin(frame.elapsed * 3.2 + p.spec.index * 0.9) * 0.055 * hoverEnv
    p.scatterPitch = p.targetPitch
    p.scatterRoll = p.targetRoll
  } else if (t < p.returnEnd) {
    const u3 = (t - p.returnStart) / Math.max(0.01, p.returnEnd - p.returnStart)
    const snap = easeGravitySnap(u3)
    p.scatterR = Math.max(-p.spec.radius * 0.3, p.targetR * (1 - snap))
    p.scatterY = p.targetY * (1 - easeInOutCubic(u3))
    p.scatterPitch = p.targetPitch * (1 - easeInOutCubic(u3))
    p.scatterRoll = p.targetRoll * (1 - easeInOutCubic(u3))
    if (!p.landTriggered && u3 >= 0.76) {
      p.landTriggered = true
      p.landImpulse = 1.0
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

  if (t < p.detachStart) {
    p.orbitAngle = p.startOrbit
  } else if (t < p.returnEnd) {
    const uOrb = (t - p.detachStart) / Math.max(0.01, p.returnEnd - p.detachStart)
    const eOrb = uOrb * uOrb * (3 - 2 * uOrb)
    p.orbitAngle = THREE.MathUtils.lerp(p.startOrbit, p.endOrbit, eOrb + 0.135 * Math.sin(TWO_PI * eOrb))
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
