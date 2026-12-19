import * as THREE from 'three'
import { easeInOutCubic } from '../../../engine/motion'
import type { TransitionMode } from '../../types/flora'
import type { PetalFrame, PetalMotion } from './PetalFrame'
import { orbital } from './modes/orbital'
import { phaseBurn } from './modes/phaseBurn'
import { laserPrint } from './modes/laserPrint'
import { counterVortex } from './modes/counterVortex'
import { singularity } from './modes/singularity'
import { constellation } from './modes/constellation'
import { cascade } from './modes/cascade'
import { riftFold } from './modes/riftFold'

const motions: Record<TransitionMode, PetalMotion> = {
  orbital,
  phase_burn: phaseBurn,
  laser_print: laserPrint,
  counter_vortex: counterVortex,
  singularity,
  constellation,
  cascade,
  rift_fold: riftFold,
}

export function updatePetals(frame: PetalFrame): boolean {
  const { t, mode, timeScale, effectiveBloom, dt } = frame
  const u = frame.materials.uniforms
  const motion = motions[mode]
  const showWire = u.uWireframeOpacity.value > 0.008
  const showPoints = u.uPointCloudOpacity.value > 0.008
  const flashArr = u.uPetalFlash.value

  let anyPetalInFlight = false

  // Precompute rift_fold Phase B wing hinge angle once per frame
  const riftFoldStart = 0.56 * timeScale
  const riftFoldEnd = 1.06 * timeScale
  const riftFoldU =
    mode === 'rift_fold'
      ? THREE.MathUtils.clamp((t - riftFoldStart) / Math.max(0.01, riftFoldEnd - riftFoldStart), 0, 1)
      : 0
  const fold = {
    start: riftFoldStart,
    end: riftFoldEnd,
    angle: easeInOutCubic(Math.pow(riftFoldU, 0.62)) * Math.PI,
  }

  for (const p of frame.petals) {
    if (frame.morphActive && motion(p, frame, fold)) anyPetalInFlight = true

    // Decay post-swap pulse, emissive rim flash & spring bloom flare
    if (p.morphWave > 0.002) {
      p.morphWave = Math.max(0, p.morphWave - dt * 2.5)
    } else {
      p.morphWave = 0
    }

    if (p.swapFlash > 0.002) {
      p.swapFlash = Math.max(0, p.swapFlash - dt * 3.1)
    } else {
      p.swapFlash = 0
    }

    if (p.landImpulse > 0.002) {
      p.landImpulse = Math.max(0, p.landImpulse - dt * 2.35)
    } else {
      p.landImpulse = 0
    }

    flashArr[p.spec.index] = Math.sin(p.swapFlash * Math.PI)

    const liveRadius = p.spec.radius + p.scatterR
    const liveAngle = p.spec.angle + p.orbitAngle
    p.pivot.position.set(
      Math.sin(liveAngle) * liveRadius + p.scatterX,
      p.spec.yOffset + p.scatterY,
      Math.cos(liveAngle) * liveRadius + p.scatterZ,
    )
    p.pivot.rotation.y = liveAngle + p.yawOffset

    const baseTilt = THREE.MathUtils.lerp(p.spec.closedTilt, p.spec.openTilt, effectiveBloom)

    const breath =
      Math.sin(frame.elapsed * 0.92 - p.spec.tierNorm * 1.15 + p.spec.seed * 2.2) *
      (0.022 + p.spec.tierNorm * 0.032)

    const breezeDir = Math.sin(p.spec.angle) * frame.pointerX + Math.cos(p.spec.angle) * frame.pointerY
    const breeze = breezeDir * (0.018 + p.spec.tierNorm * 0.05)

    const waveSine = Math.sin(p.morphWave * Math.PI)
    const scalePulse = 1 + waveSine * 0.09
    const landS = 1 - p.landImpulse
    const landFlare =
      p.landImpulse > 0
        ? Math.sin(landS * Math.PI * 1.65) *
          Math.exp(-landS * 3.4) *
          (0.24 + p.spec.tierNorm * 0.1) *
          p.landAmp *
          frame.morphRadiusScale
        : 0

    p.tiltGroup.rotation.x = baseTilt + breath + breeze + landFlare + p.scatterPitch
    p.tiltGroup.rotation.y = p.flipAngle
    p.tiltGroup.rotation.z =
      Math.sin(frame.elapsed * 0.68 + p.spec.index * 0.7) * 0.016 * (0.4 + p.spec.tierNorm) +
      Math.cos(p.spec.angle) * frame.pointerX * 0.022 +
      p.scatterRoll
    p.tiltGroup.scale.setScalar(Math.max(0.005, scalePulse * p.petalScale))

    p.wireMesh.visible = showWire
    p.points.visible = showPoints
  }

  if (frame.morphActive && !anyPetalInFlight && t >= frame.morphDuration) {
    // Guarantee exact zero rest settlement across all 40 petals after any transition completes
    for (const p of frame.petals) {
      if (p.pendingArchetype !== null) {
        p.currentArchetype = p.pendingArchetype
        p.pendingArchetype = null
        p.mesh.material = frame.materials.petals[p.currentArchetype]
      }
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
    }
    return false
  }
  return frame.morphActive
}
