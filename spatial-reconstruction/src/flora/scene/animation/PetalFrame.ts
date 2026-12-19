import type { TransitionMode } from '../../types/flora'
import type { PetalNode } from '../geometry/FlowerModel'
import type { FloraMaterialLibrary } from '../materials/floraMaterials'
import type { ShockwaveEffect } from '../effects/shockwaveEffect'

export interface PetalFrame {
  constOrbit: number
  lerpFast: number
  dt: number
  t: number
  timeScale: number
  effectiveBloom: number
  mode: TransitionMode
  petals: PetalNode[]
  materials: FloraMaterialLibrary
  shockwave: ShockwaveEffect
  morphActive: boolean
  morphDuration: number
  morphRadiusScale: number
  elapsed: number
  pointerX: number
  pointerY: number
  scanYLive: number
  phaseRadiusLive: number
  phaseActiveLive: number
  armillaryEchoFired: [boolean, boolean, boolean]
}

export type PetalMotion = (p: PetalNode, frame: PetalFrame, fold: FoldState) => boolean

export interface FoldState {
  start: number
  end: number
  angle: number
}
