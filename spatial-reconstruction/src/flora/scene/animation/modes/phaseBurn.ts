import * as THREE from 'three'
import { TWO_PI } from '../../../../engine/motion'
import type { PetalMotion } from '../PetalFrame'

export const phaseBurn: PetalMotion = (p, frame) => {
  const { t, timeScale } = frame
  let anyPetalInFlight = false
  // ---- MODE 2: PHASE EROSION (1.50s · Enhanced +45% wave surge & radial breathing) ----
  if (t < frame.morphDuration) anyPetalInFlight = true

  const uw = 1 - Math.pow(1 - THREE.MathUtils.clamp(t / (0.28 * timeScale), 0, 1), 3)
  p.scatterX = THREE.MathUtils.lerp(p.startX, 0, uw)
  p.scatterZ = THREE.MathUtils.lerp(p.startZ, 0, uw)
  p.yawOffset = THREE.MathUtils.lerp(p.startYaw, 0, uw)
  p.petalScale = THREE.MathUtils.lerp(p.startScale, 1.0, uw)
  p.orbitAngle = uw < 1 ? THREE.MathUtils.lerp(p.startOrbit, p.endOrbit, uw) : 0
  p.flipAngle =
    p.startFlip > 0.001 && uw < 1 ? THREE.MathUtils.lerp(p.startFlip, TWO_PI, uw) : 0
  p.scatterRoll = THREE.MathUtils.lerp(p.startRoll, 0, uw)

  // Dynamic living wave-front surge & radial breathing expansion right as phase shell crosses petal!
  const dFront = frame.phaseRadiusLive - p.petalDist
  const waveCrest = Math.exp(-dFront * dFront * 2.8) * frame.phaseActiveLive
  const surgeR = waveCrest * (0.26 + p.spec.tierNorm * 0.16)
  const surgeY = waveCrest * (0.14 + (1 - p.spec.tierNorm) * 0.08)
  const surgePitch = waveCrest * (0.22 + p.spec.tierNorm * 0.09)

  p.scatterR = THREE.MathUtils.lerp(p.startR, 0, uw) + surgeR
  p.scatterY = THREE.MathUtils.lerp(p.startY, 0, uw) + surgeY
  p.scatterPitch = THREE.MathUtils.lerp(p.startPitch, 0, uw) + surgePitch

  if (p.pendingArchetype !== null && (frame.phaseRadiusLive >= p.petalDist || t >= 1.24 * timeScale)) {
    p.currentArchetype = p.pendingArchetype
    p.pendingArchetype = null
    p.mesh.material = frame.materials.petals[p.currentArchetype]
    p.morphWave = 1.0
    p.swapFlash = 1.0
    p.landImpulse = 1.0
  }
  return anyPetalInFlight
}
