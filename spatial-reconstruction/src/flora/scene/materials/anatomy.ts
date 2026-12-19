import type { StyleId } from '../../types/flora'
import type { FloraMaterialLibrary } from './floraMaterials'
import type { FlowerModel } from '../geometry/FlowerModel'
import { ANATOMY_THEMES } from '../config/anatomyThemes'

export function syncAnatomyImmediate(materials: FloraMaterialLibrary, model: FlowerModel, styleId: StyleId) {
  const theme = ANATOMY_THEMES[styleId]
  materials.stem.color.copy(theme.stemColor)
  materials.stem.roughness = theme.roughness
  materials.stem.metalness = theme.metalness
  materials.stem.clearcoat = theme.clearcoat
  materials.stem.envMapIntensity = theme.envMapIntensity
  materials.stem.bumpScale = theme.bumpScale
  materials.stem.emissive.copy(theme.stemEmissive)
  materials.stem.emissiveIntensity = theme.stemEmissiveIntensity

  materials.calyx.color.copy(theme.calyxColor)
  materials.calyx.roughness = theme.roughness
  materials.calyx.metalness = theme.metalness
  materials.calyx.clearcoat = theme.clearcoat
  materials.calyx.envMapIntensity = theme.envMapIntensity
  materials.calyx.bumpScale = theme.bumpScale
  materials.calyx.emissive.copy(theme.calyxEmissive)
  materials.calyx.emissiveIntensity = theme.calyxEmissiveIntensity

  materials.anatomyWireframe.opacity = theme.anatomyWireOpacity
  model.anatomyWireGroup.visible = theme.anatomyWireOpacity > 0.005

  materials.pistil.color.copy(theme.pistilColor)
  materials.pistil.emissive.copy(theme.pistilEmissive)
  materials.pistil.emissiveIntensity = theme.pistilEmissiveIntensity
  materials.pistil.envMapIntensity = theme.envMapIntensity
  materials.filament.color.copy(theme.filamentColor)
  materials.anther.color.copy(theme.antherColor)
  materials.anther.emissive.copy(theme.antherEmissive)
  materials.anther.emissiveIntensity = theme.antherEmissiveIntensity
}

export function updateAnatomy(
  materials: FloraMaterialLibrary, model: FlowerModel, activeStyle: StyleId,
  elapsed: number, laserHoloBoostLive: number, heartCharge: number,
  lerpSlow: number, lerpMed: number, overlayLerp: number,
) {
  const theme = ANATOMY_THEMES[activeStyle]
  materials.stem.color.lerp(theme.stemColor, lerpSlow)
  materials.stem.roughness += (theme.roughness - materials.stem.roughness) * lerpSlow
  materials.stem.metalness += (theme.metalness - materials.stem.metalness) * lerpSlow
  materials.stem.clearcoat += (theme.clearcoat - materials.stem.clearcoat) * lerpSlow
  materials.stem.envMapIntensity +=
    (theme.envMapIntensity - materials.stem.envMapIntensity) * lerpSlow
  materials.stem.bumpScale += (theme.bumpScale - materials.stem.bumpScale) * lerpSlow
  materials.stem.emissive.lerp(theme.stemEmissive, lerpSlow)
  materials.stem.emissiveIntensity +=
    (theme.stemEmissiveIntensity - materials.stem.emissiveIntensity) * lerpSlow

  materials.calyx.color.lerp(theme.calyxColor, lerpSlow)
  materials.calyx.roughness += (theme.roughness - materials.calyx.roughness) * lerpSlow
  materials.calyx.metalness += (theme.metalness - materials.calyx.metalness) * lerpSlow
  materials.calyx.clearcoat += (theme.clearcoat - materials.calyx.clearcoat) * lerpSlow
  materials.calyx.envMapIntensity +=
    (theme.envMapIntensity - materials.calyx.envMapIntensity) * lerpSlow
  materials.calyx.bumpScale += (theme.bumpScale - materials.calyx.bumpScale) * lerpSlow
  materials.calyx.emissive.lerp(theme.calyxEmissive, lerpSlow)
  materials.calyx.emissiveIntensity +=
    (theme.calyxEmissiveIntensity - materials.calyx.emissiveIntensity) * lerpSlow

  const targetAnatomyWire = Math.max(theme.anatomyWireOpacity, laserHoloBoostLive * 0.28)
  materials.anatomyWireframe.opacity +=
    (targetAnatomyWire - materials.anatomyWireframe.opacity) * overlayLerp
  model.anatomyWireGroup.visible = materials.anatomyWireframe.opacity > 0.005

  materials.pistil.color.lerp(theme.pistilColor, lerpSlow)
  materials.pistil.emissive.lerp(theme.pistilEmissive, lerpSlow)
  materials.pistil.emissiveIntensity +=
    (theme.pistilEmissiveIntensity + heartCharge * 0.55 - materials.pistil.emissiveIntensity) *
    lerpMed
  materials.pistil.envMapIntensity +=
    (theme.envMapIntensity - materials.pistil.envMapIntensity) * lerpSlow
  materials.filament.color.lerp(theme.filamentColor, lerpSlow)
  materials.anther.color.lerp(theme.antherColor, lerpSlow)
  materials.anther.emissive.lerp(theme.antherEmissive, lerpSlow)
  const antherBreath = 1 + 0.12 * Math.sin(elapsed * 2.15)
  materials.anther.emissiveIntensity +=
    (theme.antherEmissiveIntensity * antherBreath +
      heartCharge * 0.65 -
      materials.anther.emissiveIntensity) *
    lerpMed
}
