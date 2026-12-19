import * as THREE from 'three'
import { TWO_PI, easeInOutCubic, easeInOutQuad } from '../../../../engine/motion'
import type { PetalMotion } from '../PetalFrame'

export const cascade: PetalMotion = (p, frame) => {
  const { t } = frame
  let anyPetalInFlight = false
  // ---- MODE 7: PETAL CASCADE (1.75s · Crosswind flutter fall -> reverse waterfall rebirth) ----
  if (t < p.returnEnd) anyPetalInFlight = true

  // Precompute deterministic resting bottom attitude for exact C0 continuity between Phase A/B/C
  const dropFlutterRoll = Math.sin(Math.PI * 3.2 + p.spec.seed * 7.0) * 0.42 + p.targetRoll
  const dropFlutterPitch = p.targetPitch
  const dropFlutterYaw = Math.sin(Math.PI * 1.8 + p.spec.seed * 4.0) * 0.55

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
    // Phase A: Aerodynamic diagonal crosswind flutter fall & dissolve into lower mist
    const uFall = THREE.MathUtils.clamp((t - p.detachStart) / Math.max(0.01, p.detachEnd - p.detachStart), 0, 1)
    const eFall = uFall * uFall * (1.5 - 0.5 * uFall)
    const swayEnv = Math.sin(uFall * Math.PI)
    const swayX = Math.sin(uFall * Math.PI * 2.5 + p.spec.seed * 6.28) * 0.46 * swayEnv
    const swayZ = Math.cos(uFall * Math.PI * 2.1 + p.spec.seed * 5.0) * 0.34 * swayEnv

    p.scatterR = THREE.MathUtils.lerp(p.startR, p.targetR, eFall)
    p.scatterX = THREE.MathUtils.lerp(p.startX, p.targetX, eFall) + swayX
    p.scatterZ = THREE.MathUtils.lerp(p.startZ, p.targetZ, eFall) + swayZ
    p.scatterY = THREE.MathUtils.lerp(p.startY, p.targetY, eFall)
    p.orbitAngle = THREE.MathUtils.lerp(p.startOrbit, p.endOrbit, eFall)
    p.flipAngle = THREE.MathUtils.lerp(p.startFlip, 0, eFall)
    p.scatterRoll =
      THREE.MathUtils.lerp(p.startRoll, dropFlutterRoll, eFall) +
      Math.sin(uFall * Math.PI * 3.4 + p.spec.seed * 7.0) * 0.65 * swayEnv
    p.scatterPitch =
      THREE.MathUtils.lerp(p.startPitch, dropFlutterPitch, eFall) +
      Math.cos(uFall * Math.PI * 2.8 + p.spec.seed * 4.0) * 0.32 * swayEnv
    p.yawOffset = THREE.MathUtils.lerp(p.startYaw, dropFlutterYaw, eFall)
    const shrinkU = THREE.MathUtils.clamp((uFall - 0.4) / 0.6, 0, 1)
    p.petalScale = THREE.MathUtils.lerp(p.startScale, 0.05, easeInOutQuad(shrinkU))
  } else if (t < p.returnStart) {
    // Phase B: Hidden in luminous lower mist — complete material metamorphosis!
    p.scatterR = p.targetR
    p.scatterX = p.targetX
    p.scatterZ = p.targetZ
    p.scatterY = p.targetY
    p.orbitAngle = 0
    p.flipAngle = 0
    p.scatterRoll = dropFlutterRoll
    p.scatterPitch = dropFlutterPitch
    p.yawOffset = dropFlutterYaw
    p.petalScale = 0.05
    if (p.pendingArchetype !== null && t >= p.flipStart) {
      p.currentArchetype = p.pendingArchetype
      p.pendingArchetype = null
      p.mesh.material = frame.materials.petals[p.currentArchetype]
    }
  } else if (t < p.returnEnd) {
    // Phase C: Reverse-waterfall helical spiral ascent back into radiant blossom!
    if (p.pendingArchetype !== null) {
      p.currentArchetype = p.pendingArchetype
      p.pendingArchetype = null
      p.mesh.material = frame.materials.petals[p.currentArchetype]
    }
    const uRise = THREE.MathUtils.clamp((t - p.returnStart) / Math.max(0.01, p.returnEnd - p.returnStart), 0, 1)
    if (!p.burstFlashed && uRise >= 0.16) {
      p.burstFlashed = true
      p.swapFlash = 0.92
      p.morphWave = 0.85
    }
    const eRise = easeInOutCubic(uRise)
    const helixEnv = Math.sin(uRise * Math.PI) // Strictly 0 at uRise=0 & uRise=1 for exact continuity!
    const helixAngle = p.spec.angle + (1 - eRise) * TWO_PI * 1.35
    const helixR = helixEnv * (1.15 + p.spec.tierNorm * 0.85) * frame.morphRadiusScale

    p.scatterX = THREE.MathUtils.lerp(p.targetX, 0, eRise) + Math.sin(helixAngle) * helixR
    p.scatterZ = THREE.MathUtils.lerp(p.targetZ, 0, eRise) + Math.cos(helixAngle) * helixR
    p.scatterY = THREE.MathUtils.lerp(p.targetY, 0, eRise)
    p.scatterR = THREE.MathUtils.lerp(p.targetR, 0, eRise)
    p.orbitAngle = 0
    p.flipAngle = 0
    p.yawOffset = THREE.MathUtils.lerp(dropFlutterYaw, 0, eRise) + helixEnv * 0.65
    p.scatterPitch = THREE.MathUtils.lerp(dropFlutterPitch, 0, eRise) - helixEnv * 0.3
    p.scatterRoll = THREE.MathUtils.lerp(dropFlutterRoll, 0, eRise) + helixEnv * 0.42
    p.petalScale = THREE.MathUtils.lerp(0.05, 1.0, Math.min(1, Math.pow(uRise, 0.68)))
    if (!p.landTriggered && uRise >= 0.8) {
      p.landTriggered = true
      p.landImpulse = 0.82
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
      p.landImpulse = 0.82
    }
  }
  return anyPetalInFlight
}
