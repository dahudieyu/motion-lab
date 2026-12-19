import * as THREE from 'three'
import type { StyleId } from '../../types/flora'
import { BACKDROP_CONFIGS } from './cosmicBackdrop'
import { STYLES } from '../config/styles'
import type { OrbitCamera } from '../../../engine/OrbitCamera'

export class FlowerLights {
  private readonly ambientLight: THREE.AmbientLight
  private readonly hemiLight: THREE.HemisphereLight
  private readonly keyLight: THREE.DirectionalLight
  private readonly rimCyanLight: THREE.PointLight
  private readonly rimVioletLight: THREE.PointLight
  private readonly rimGoldLight: THREE.PointLight
  private readonly heartLight: THREE.PointLight
  private readonly cursorLight: THREE.PointLight
  private readonly backRimLight: THREE.DirectionalLight
  private readonly tmpColor = new THREE.Color()
  private readonly tmpVec = new THREE.Vector3()
  private readonly tmpVec2 = new THREE.Vector3()
  private readonly camRight = new THREE.Vector3()
  private readonly camUp = new THREE.Vector3()
  private readonly camFwd = new THREE.Vector3()

  constructor(scene: THREE.Scene, initialStyle: StyleId) {
    const styleDef = STYLES[initialStyle]
    const L = styleDef.lights
    const initBackdrop = BACKDROP_CONFIGS[initialStyle]
    this.ambientLight = new THREE.AmbientLight(L.ambientColor, L.ambientIntensity)
    this.hemiLight = new THREE.HemisphereLight(L.hemiSkyColor, L.hemiGroundColor, L.hemiIntensity)
    this.keyLight = new THREE.DirectionalLight(L.keyColor, L.keyIntensity)
    this.keyLight.position.set(...L.keyPos)

    this.rimCyanLight = new THREE.PointLight(L.rimCyanColor, L.rimCyanIntensity, 22, 1.35)
    this.rimCyanLight.position.set(...L.rimCyanPos)
    this.rimVioletLight = new THREE.PointLight(L.rimVioletColor, L.rimVioletIntensity, 22, 1.35)
    this.rimVioletLight.position.set(...L.rimVioletPos)
    this.rimGoldLight = new THREE.PointLight(L.rimGoldColor, L.rimGoldIntensity, 22, 1.35)
    this.rimGoldLight.position.set(...L.rimGoldPos)

    this.heartLight = new THREE.PointLight(L.heartColor, L.heartIntensity, 10, 1.0)
    this.heartLight.position.set(0, 1.45, 0)

    // Hidden soft mouse-following interactive specular fill light
    this.cursorLight = new THREE.PointLight(
      styleDef.cursorLightHex,
      styleDef.cursorLightIntensity,
      9.5,
      1.35,
    )
    this.cursorLight.position.set(0, 1.4, 3.2)

    // Camera-tracked deep-space backlight rim matching the cosmic halo behind the flower
    this.backRimLight = new THREE.DirectionalLight(
      initBackdrop.backRimColor,
      initBackdrop.backRimIntensity,
    )
    this.backRimLight.position.set(0, 2.2, -6.5)

    scene.add(
      this.ambientLight,
      this.hemiLight,
      this.keyLight,
      this.rimCyanLight,
      this.rimVioletLight,
      this.rimGoldLight,
      this.heartLight,
      this.cursorLight,
      this.backRimLight,
    )
  }

  align(styleId: StyleId, rig: OrbitCamera): void {
    const bd = BACKDROP_CONFIGS[styleId]
    this.backRimLight.color.set(bd.backRimColor)
    this.backRimLight.intensity = bd.backRimIntensity
    rig.camera.getWorldDirection(this.camFwd)
    this.backRimLight.position
      .copy(rig.controls.target)
      .addScaledVector(this.camFwd, 6.5)
    this.backRimLight.position.y += 2.2
  }

  update(
    style: StyleId, rig: OrbitCamera, pointerX: number, pointerY: number,
    elapsed: number, bloomCurrent: number, heartCharge: number,
    lerpSlow: number, lerpMed: number, lerpFast: number,
  ): void {
    const def = STYLES[style]
    const bd = BACKDROP_CONFIGS[style]
    const L = def.lights
    this.ambientLight.color.lerp(this.tmpColor.set(L.ambientColor), lerpSlow)
    this.ambientLight.intensity += (L.ambientIntensity - this.ambientLight.intensity) * lerpSlow

    this.hemiLight.color.lerp(this.tmpColor.set(L.hemiSkyColor), lerpSlow)
    this.hemiLight.groundColor.lerp(this.tmpColor.set(L.hemiGroundColor), lerpSlow)
    this.hemiLight.intensity += (L.hemiIntensity - this.hemiLight.intensity) * lerpSlow

    this.keyLight.color.lerp(this.tmpColor.set(L.keyColor), lerpSlow)
    this.keyLight.intensity += (L.keyIntensity - this.keyLight.intensity) * lerpSlow
    this.keyLight.position.lerp(this.tmpVec.set(...L.keyPos), lerpSlow)

    this.rimCyanLight.color.lerp(this.tmpColor.set(L.rimCyanColor), lerpSlow)
    this.rimCyanLight.intensity += (L.rimCyanIntensity - this.rimCyanLight.intensity) * lerpSlow
    this.rimCyanLight.position.lerp(this.tmpVec.set(...L.rimCyanPos), lerpSlow)

    this.rimVioletLight.color.lerp(this.tmpColor.set(L.rimVioletColor), lerpSlow)
    this.rimVioletLight.intensity += (L.rimVioletIntensity - this.rimVioletLight.intensity) * lerpSlow
    this.rimVioletLight.position.lerp(this.tmpVec.set(...L.rimVioletPos), lerpSlow)

    this.rimGoldLight.color.lerp(this.tmpColor.set(L.rimGoldColor), lerpSlow)
    this.rimGoldLight.intensity += (L.rimGoldIntensity - this.rimGoldLight.intensity) * lerpSlow
    this.rimGoldLight.position.lerp(this.tmpVec.set(...L.rimGoldPos), lerpSlow)

    const openDamp = 1.0 - bloomCurrent * 0.2
    const heartPulse = Math.sin(elapsed * 2.15) * 0.65 + Math.sin(elapsed * 4.7) * 0.35
    const targetHeartInt = Math.max(
      0,
      (L.heartIntensity + heartPulse * L.heartPulseAmp) * openDamp + heartCharge,
    )
    this.heartLight.color.lerp(this.tmpColor.set(L.heartColor), lerpSlow)
    this.heartLight.intensity += (targetHeartInt - this.heartLight.intensity) * lerpFast

    rig.camera.getWorldDirection(this.camFwd)
    this.camRight.crossVectors(this.camFwd, rig.camera.up).normalize()
    this.camUp.crossVectors(this.camRight, this.camFwd).normalize()

    this.tmpVec2
      .copy(rig.controls.target)
      .addScaledVector(this.camFwd, -3.15)
      .addScaledVector(this.camRight, pointerX * 3.4)
      .addScaledVector(this.camUp, -pointerY * 2.5)
    this.cursorLight.position.lerp(this.tmpVec2, lerpMed)
    this.cursorLight.color.lerp(this.tmpColor.set(def.cursorLightHex), lerpSlow)
    this.cursorLight.intensity += (def.cursorLightIntensity - this.cursorLight.intensity) * lerpSlow

    this.tmpVec2
      .copy(rig.controls.target)
      .addScaledVector(this.camFwd, 6.5)
    this.tmpVec2.y += 2.2
    this.backRimLight.position.lerp(this.tmpVec2, lerpMed)
    this.backRimLight.color.lerp(this.tmpColor.set(bd.backRimColor), lerpSlow)
    this.backRimLight.intensity += (bd.backRimIntensity - this.backRimLight.intensity) * lerpSlow
  }
}
