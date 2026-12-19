import * as THREE from 'three'
import { TWO_PI } from '../../../../engine/motion'
import type { PetalMotion } from '../PetalFrame'

export const laserPrint: PetalMotion = (p, frame) => {
  const { lerpFast, t, timeScale } = frame
  let anyPetalInFlight = false
  // ---- MODE 3: LIDAR LASER PRINT (1.60s · Enhanced tiered holographic levitation +0.18..+0.52) ----
  if (t < frame.morphDuration) anyPetalInFlight = true

  const uw = 1 - Math.pow(1 - THREE.MathUtils.clamp(t / (0.26 * timeScale), 0, 1), 3)
  p.scatterX = THREE.MathUtils.lerp(p.startX, 0, uw)
  p.scatterZ = THREE.MathUtils.lerp(p.startZ, 0, uw)
  p.yawOffset = THREE.MathUtils.lerp(p.startYaw, 0, uw)
  p.petalScale = THREE.MathUtils.lerp(p.startScale, 1.0, uw)
  p.orbitAngle = uw < 1 ? THREE.MathUtils.lerp(p.startOrbit, p.endOrbit, uw) : 0
  p.flipAngle =
    p.startFlip > 0.001 && uw < 1 ? THREE.MathUtils.lerp(p.startFlip, TWO_PI, uw) : 0
  p.scatterRoll = THREE.MathUtils.lerp(p.startRoll, 0, uw)

  const tierLiftY = p.laserTierLiftY // Inner +0.52 -> Outer +0.18 unmistakable 3D exploded tiers!
  const tierLiftR = THREE.MathUtils.lerp(0.06, 0.22, p.spec.tierNorm)

  if (t < 0.64 * timeScale) {
    if (!p.scanLifted && frame.scanYLive >= p.petalPrintY) {
      p.scanLifted = true
      p.swapFlash = 0.52
    }
    const targetLiftY = p.scanLifted ? tierLiftY : 0
    const targetLiftR = p.scanLifted ? tierLiftR : THREE.MathUtils.lerp(p.startR, 0, uw)
    p.scatterY += (targetLiftY - p.scatterY) * lerpFast
    p.scatterR += (targetLiftR - p.scatterR) * lerpFast
    p.scatterPitch = p.scanLifted
      ? Math.sin(frame.elapsed * 20.0 + p.spec.index * 1.4) * 0.045 - 0.06
      : THREE.MathUtils.lerp(p.startPitch, 0, uw)
  } else if (t < 0.8 * timeScale) {
    p.scatterY += (tierLiftY - p.scatterY) * lerpFast
    p.scatterR += (tierLiftR - p.scatterR) * lerpFast
    p.scatterPitch = Math.sin(frame.elapsed * 18.0 + p.spec.index * 1.4) * 0.035 - 0.06
  } else {
    if (p.pendingArchetype !== null && (frame.scanYLive <= p.petalPrintY || t >= 1.5 * timeScale)) {
      p.currentArchetype = p.pendingArchetype
      p.pendingArchetype = null
      p.mesh.material = frame.materials.petals[p.currentArchetype]
      p.morphWave = 1.0
      p.swapFlash = 1.0
      p.landImpulse = 0.95
    }
    const printed = p.pendingArchetype === null
    if (t >= 1.56 * timeScale) {
      p.scatterY = 0
      p.scatterR = 0
      p.scatterPitch = 0
    } else {
      p.scatterY += ((printed ? 0 : tierLiftY) - p.scatterY) * lerpFast
      p.scatterR += ((printed ? 0 : tierLiftR) - p.scatterR) * lerpFast
      p.scatterPitch += ((printed ? 0 : -0.06) - p.scatterPitch) * lerpFast
    }
  }
  return anyPetalInFlight
}
