import { TWO_PI, easeInOutCubic, easeInOutQuad } from '../../engine/motion'
import { preparePetals } from './animation/preparePetals'
import * as THREE from 'three'
import { FrameLoop } from '../../engine/FrameLoop'
import { OrbitCamera } from '../../engine/OrbitCamera'
import { createRenderer } from '../../engine/renderer'
import { createPostProcessing } from '../../engine/postprocessing'
import { FlowerLights } from './environment/FlowerLights'
import { syncAnatomyImmediate, updateAnatomy } from './materials/anatomy'
import { BASE_FOV, BASE_MODE_DURATIONS, SHUFFLE_MODE_DURATIONS, evaluateModeFov } from './animation/motionProfile'
import { updatePetals } from './animation/updatePetals'
import { FlowerModel, type PetalNode } from './geometry/FlowerModel'
import type {
  CameraPreset,
  FloraStats,
  MaterialArchetype,
  StyleId,
  TransitionMode,
} from '../types/flora'
import { ARCHETYPE_LABELS, STYLES } from './config/styles'
import {
  createShockwaveEffect,
  type ShockwaveEffect,
} from './effects/shockwaveEffect'
import {
  createCosmicBackdrop,
  type CosmicBackdrop,
} from './environment/cosmicBackdrop'
import { createStudioEnvironments, type StudioEnvironments } from './environment/studioEnvs'
import { createPolarRingGeometry } from './geometry/flowerGeometry'
import { createFloraMaterials, type FloraMaterialLibrary } from './materials/floraMaterials'
import { createParticleSystems, type FloraParticleSystems } from './particles/particleSystems'
import { createProceduralTexturePack, type ProceduralTexturePack } from './textures/proceduralTextures'

const ALL_ARCHETYPES: readonly MaterialArchetype[] = [
  'celadon',
  'mercury',
  'telemetry',
  'prism',
  'magma',
] as const

export interface FloraEngineCallbacks {
  onStatsChange?: (stats: FloraStats) => void
  onUserCameraStart?: () => void
  onUserCameraEnd?: () => void
}

export class FloraEngine {
  private readonly container: HTMLElement
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene: THREE.Scene
  private readonly rig: OrbitCamera
  private readonly post: ReturnType<typeof createPostProcessing>
  private readonly textures: ProceduralTexturePack
  private readonly envs: StudioEnvironments
  private readonly cosmicBackdrop: CosmicBackdrop
  private readonly materials: FloraMaterialLibrary
  private readonly particles: FloraParticleSystems
  private readonly shockwave: ShockwaveEffect
  private readonly isSoftwareRenderer: boolean

  private readonly model: FlowerModel
  private readonly polarRingsGroup = new THREE.Group()
  private readonly polarRingOuter: THREE.LineSegments
  private readonly polarRingInner: THREE.LineSegments
  private readonly disposableGeometries: THREE.BufferGeometry[] = []

  private readonly lights: FlowerLights

  // Reusable math objects (zero per-frame allocations)
  private readonly bgColorCurrent = new THREE.Color()
  private readonly bgColorTarget = new THREE.Color()
  private readonly fog: THREE.FogExp2

  // Interactive & animation state
  private activeStyle: StyleId = 'celadon'
  private bloomTarget = 0.7
  private bloomCurrent = 0.7
  private elapsed = 0
  private readonly loop: FrameLoop
  private disposed = false

  // Unified 8-Mode Transition Choreography state
  private morphActive = false
  private activeMorphMode: TransitionMode = 'orbital'
  private morphElapsed = 10
  private morphDuration = BASE_MODE_DURATIONS.orbital
  private morphRadiusScale = 1.0
  private morphIsShuffle = false
  private morphSpinVel = 0
  private pendingEnvStyle: StyleId | null = null
  private envSwapDelay = 0
  private chromaticCurrent = 0
  private exposureSurgeCurrent = 0
  private flareStrengthCurrent = 0
  private phaseActiveLive = 0
  private phaseRadiusLive = 0
  private scanActiveLive = 0
  private scanYLive = -1.6
  private laserHoloBoostLive = 0
  private armillaryEchoFired: [boolean, boolean, boolean] = [false, false, false]

  // Pointer parallax & cursor specular fill light
  private pointerTargetX = 0
  private pointerTargetY = 0
  private pointerX = 0
  private pointerY = 0

  // Metrics & Chimera tracking
  private chimeraSeed = 'CANONICAL'
  private chimeraMixLabel = 'MGM 18 · MRC 09 · PRS 13'
  private readonly callbacks: FloraEngineCallbacks

  constructor(
    container: HTMLElement,
    initialStyle: StyleId,
    initialBloom: number,
    initialAutoRotate: boolean,
    callbacks: FloraEngineCallbacks = {},
  ) {
    this.container = container
    this.activeStyle = initialStyle
    this.bloomTarget = initialBloom
    this.bloomCurrent = initialBloom
    this.callbacks = callbacks

    const { renderer, canvas, width, height, pixelRatio, isSoftwareRenderer } =
      createRenderer(container, STYLES[initialStyle].exposure, 'flora-webgl-canvas')
    this.renderer = renderer
    this.isSoftwareRenderer = isSoftwareRenderer

    this.scene = new THREE.Scene()
    const styleDef = STYLES[initialStyle]
    this.bgColorCurrent.set(styleDef.background)
    this.bgColorTarget.set(styleDef.background)
    this.scene.background = this.bgColorCurrent
    this.fog = new THREE.FogExp2(this.bgColorCurrent.getHex(), styleDef.fogDensity)
    this.scene.fog = this.fog

    // Sculptural telephoto camera initialized from the active style's signature preset
    this.rig = new OrbitCamera(canvas, width / height, styleDef.cameraPreset, initialAutoRotate, BASE_FOV)
    this.rig.controls.addEventListener('start', this.handleControlsStart)
    this.rig.controls.addEventListener('end', this.handleControlsEnd)

    // Procedural studio environments, deep-space backdrop & textures (100% local code)
    this.textures = createProceduralTexturePack()
    this.envs = createStudioEnvironments(this.renderer)
    this.cosmicBackdrop = createCosmicBackdrop(initialStyle)
    this.cosmicBackdrop.setPixelRatio(pixelRatio)
    this.scene.add(this.cosmicBackdrop.group)

    this.materials = createFloraMaterials(this.textures, this.envs)
    this.materials.uniforms.uPixelRatio.value = pixelRatio
    this.materials.uniforms.uFlashColor.value.set(styleDef.flashHex)
    this.scene.environment = this.envs.celadonEnv

    this.lights = new FlowerLights(this.scene, initialStyle)

    // Assemble procedural botanical sculpture elevated cleanly above bottom HUD console
    this.model = new FlowerModel(this.materials)
    this.scene.add(this.model.flowerRig)
    // 3D radial Morph Shockwave Ring & stardust burst
    this.shockwave = createShockwaveEffect()
    this.shockwave.setPixelRatio(pixelRatio)
    this.scene.add(this.shockwave.group)

    // Polar measurement rings for Telemetry & Chimera
    const outerRingGeo = createPolarRingGeometry(3.38, 72, true)
    const innerRingGeo = createPolarRingGeometry(2.54, 48, false)
    this.disposableGeometries.push(outerRingGeo, innerRingGeo)

    this.polarRingOuter = new THREE.LineSegments(outerRingGeo, this.materials.polarRingOuter)
    this.polarRingOuter.rotation.x = 0.22
    this.polarRingOuter.rotation.z = -0.14

    this.polarRingInner = new THREE.LineSegments(innerRingGeo, this.materials.polarRingInner)
    this.polarRingInner.rotation.x = -0.34
    this.polarRingInner.rotation.z = 0.26

    this.polarRingsGroup.position.set(0, 0.68, 0)
    this.polarRingsGroup.add(this.polarRingOuter, this.polarRingInner)
    this.scene.add(this.polarRingsGroup)

    // GPU-accelerated atmospheric particle systems
    this.particles = createParticleSystems(this.textures, this.materials.mercuryDroplet)
    this.particles.setPixelRatio(pixelRatio)
    this.scene.add(this.particles.group)

    this.post = createPostProcessing(renderer, this.scene, this.rig.camera, width, height, pixelRatio, styleDef)

    // Pre-compile all 5 petal material programs + all 4 transition FX suites on hardware GPUs
    if (!this.isSoftwareRenderer) {
      this.warmUpShaders()
    }

    // Apply initial materials immediately
    this.applyStyleImmediate(initialStyle)
    this.emitStats()

    // Event bindings
    window.addEventListener('resize', this.handleResize)
    window.addEventListener('pointermove', this.handlePointerMove, { passive: true })

    this.loop = new FrameLoop(this.renderFrame, isSoftwareRenderer)
    this.loop.start()
  }

  private warmUpShaders(): void {
    this.shockwave.setWarmUpVisible(true)
    for (let i = 0; i < ALL_ARCHETYPES.length && i < this.model.petals.length; i++) {
      this.model.petals[i].mesh.material = this.materials.petals[ALL_ARCHETYPES[i]]
      this.model.petals[i].wireMesh.visible = true
      this.model.petals[i].points.visible = true
    }
    this.renderer.compile(this.scene, this.rig.camera)
    this.shockwave.setWarmUpVisible(false)
    for (let i = 0; i < ALL_ARCHETYPES.length && i < this.model.petals.length; i++) {
      this.model.petals[i].wireMesh.visible = false
      this.model.petals[i].points.visible = false
    }
  }

  private getCanonicalChimeraArchetype(tier: number): MaterialArchetype {
    if (tier >= 3) return 'magma'
    if (tier === 2) return 'mercury'
    return 'prism'
  }

  private applyEnvForStyle(styleId: StyleId): void {
    if (styleId === 'celadon') {
      this.scene.environment = this.envs.celadonEnv
    } else if (styleId === 'mercury') {
      this.scene.environment = this.envs.mercuryEnv
    } else if (styleId === 'prism') {
      this.scene.environment = this.envs.prismEnv
    } else {
      // Isolated dark low-key studio for telemetry, magma, and chimera anatomy
      this.scene.environment = this.envs.darkStudioEnv
    }
  }

  private applyStyleImmediate(styleId: StyleId): void {
    const def = STYLES[styleId]
    this.applyEnvForStyle(styleId)
    this.cosmicBackdrop.applyImmediate(styleId, this.rig.camera, this.rig.controls.target)
    this.lights.align(styleId, this.rig)

    this.materials.uniforms.uWireframeOpacity.value = def.wireframeOpacity
    this.materials.uniforms.uPointCloudOpacity.value = def.pointCloudOpacity
    this.materials.uniforms.uPolarRingOpacity.value = def.polarRingsOpacity
    this.materials.uniforms.uMercuryWaveAmp.value = def.mercuryWaveAmp
    this.materials.uniforms.uFlashColor.value.set(def.flashHex)
    this.post.cinematicPass.uniforms['uFlareColor'].value.set(def.flashHex)
    this.materials.polarRingOuter.opacity = def.polarRingsOpacity * 0.44
    this.materials.polarRingInner.opacity = def.polarRingsOpacity * 0.3

    for (const p of this.model.petals) {
      const archetype: MaterialArchetype =
        styleId === 'chimera' ? this.getCanonicalChimeraArchetype(p.spec.tier) : styleId
      p.currentArchetype = archetype
      p.pendingArchetype = null
      p.mesh.material = this.materials.petals[archetype]
    }
    syncAnatomyImmediate(this.materials, this.model, styleId)
  }

  /**
   * Unified 8-Mode Master Cinematic Transition Launcher:
   *  1. orbital        — 4-stage 3D golden-angle orbital petal ring + 360° bullet-time flip (1.65s)
   *  2. phase_burn     — 3D organic noise energy sphere wave erosion + enhanced surge (1.50s)
   *  3. laser_print    — Upward holographic LiDAR dissolve + tiered hover -> downward print (1.60s)
   *  4. counter_vortex — 3-tier armillary counter-rotating rings + 3-stage magnetic snap (1.55s)
   *  5. singularity    — Gravitational swallow into event horizon -> supernova origami bloom (1.70s)
   *  6. constellation  — 40-node golden Fibonacci 3D lattice + meridian aurora sweep (1.75s)
   *  7. cascade        — Aerodynamic crosswind blossom fall -> reverse-waterfall spiral rebirth (1.75s)
   *  8. rift_fold      — Vertical dimensional portal + left/right wings 180° mirror flip (1.65s)
   *
   * Always snapshots every petal's full 3D position, orientation, and scale so interrupting
   * ANY mode mid-flight transitions smoothly with zero teleportation or shader residue.
   */
  private launchTransition(
    styleId: StyleId,
    mode: TransitionMode,
    durationSec: number,
    radiusScale: number,
    isShuffle: boolean,
    resolveArchetype: (petal: PetalNode, index: number) => MaterialArchetype,
  ): void {
    const def = STYLES[styleId]
    const timeScale = durationSec / BASE_MODE_DURATIONS[mode]

    this.morphActive = true
    this.activeMorphMode = mode
    this.morphElapsed = 0
    this.morphDuration = durationSec
    this.morphRadiusScale = radiusScale
    this.morphIsShuffle = isShuffle
    this.armillaryEchoFired = [false, false, false]

    this.materials.uniforms.uFlashColor.value.set(def.flashHex)
    this.post.cinematicPass.uniforms['uFlareColor'].value.set(def.flashHex)

    if (mode === 'phase_burn') {
      this.materials.uniforms.uPhaseColor.value.set(def.flashHex)
      this.materials.uniforms.uPhaseIsLight.value = def.isLight ? 1.0 : 0.0
      this.phaseRadiusLive = 0.0
      this.morphSpinVel = 1.15
      this.envSwapDelay = 0.48 * timeScale
    } else if (mode === 'laser_print') {
      this.materials.uniforms.uScanColor.value.set(def.shockwaveHex)
      this.materials.uniforms.uScanIsLight.value = def.isLight ? 1.0 : 0.0
      this.scanYLive = -1.6
      this.morphSpinVel = 0.72
      this.envSwapDelay = 0.68 * timeScale
    } else if (mode === 'counter_vortex') {
      this.morphSpinVel = 0.65
      this.envSwapDelay = 0.62 * timeScale
    } else if (mode === 'singularity') {
      this.morphSpinVel = 0.92
      this.envSwapDelay = 0.66 * timeScale
    } else if (mode === 'constellation') {
      this.morphSpinVel = 0.0
      this.envSwapDelay = 0.78 * timeScale
    } else if (mode === 'cascade') {
      this.morphSpinVel = 0.55
      this.envSwapDelay = 0.69 * timeScale
    } else if (mode === 'rift_fold') {
      this.morphSpinVel = 0.0
      this.envSwapDelay = 0.68 * timeScale
    } else {
      this.morphSpinVel = isShuffle ? 1.55 : 2.05
      this.envSwapDelay = 0.64 * timeScale
    }

    this.pendingEnvStyle = styleId
    this.shockwave.trigger(mode, def.shockwaveHex, def.flashHex, def.isLight, durationSec, radiusScale)

    preparePetals(this.model.petals, this.bloomCurrent, mode, timeScale, radiusScale, resolveArchetype)
  }

  public setStyle(styleId: StyleId, flyCamera = false, mode: TransitionMode = 'orbital'): void {
    const styleChanged = this.activeStyle !== styleId
    if (!styleChanged && !flyCamera) return

    this.activeStyle = styleId
    const def = STYLES[styleId]
    this.bgColorTarget.set(def.background)

    if (styleId === 'chimera') {
      this.chimeraSeed = 'CANONICAL'
      this.chimeraMixLabel = 'MGM 18 · MRC 09 · PRS 13'
    }

    if (styleChanged) {
      const duration = BASE_MODE_DURATIONS[mode]
      this.launchTransition(styleId, mode, duration, 1.0, false, (p) =>
        styleId === 'chimera' ? this.getCanonicalChimeraArchetype(p.spec.tier) : styleId,
      )
    }

    if (flyCamera) {
      this.flyToCameraPreset(def.cameraPreset)
    }

    this.emitStats()
  }

  public flyToCameraPreset(preset: CameraPreset, duration = 1.75): void {
    this.rig.flyToCameraPreset(preset, duration)
  }

  public shuffleChimera(mode: TransitionMode = 'orbital'): void {
    this.activeStyle = 'chimera'
    const def = STYLES.chimera
    this.bgColorTarget.set(def.background)

    const deck: MaterialArchetype[] = []
    for (const arch of ALL_ARCHETYPES) {
      for (let k = 0; k < 5; k++) {
        deck.push(arch)
      }
    }
    while (deck.length < this.model.petals.length) {
      deck.push(ALL_ARCHETYPES[Math.floor(Math.random() * ALL_ARCHETYPES.length)])
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      const tmp = deck[i]
      deck[i] = deck[j]
      deck[j] = tmp
    }

    const counts: Record<MaterialArchetype, number> = {
      celadon: 0,
      mercury: 0,
      telemetry: 0,
      prism: 0,
      magma: 0,
    }
    for (const arch of deck) {
      counts[arch]++
    }

    const duration = SHUFFLE_MODE_DURATIONS[mode]
    const radiusScale = mode === 'orbital' ? 0.65 : mode === 'constellation' ? 0.82 : 0.78

    this.launchTransition('chimera', mode, duration, radiusScale, true, (_p, idx) => deck[idx])

    const seedHex = Math.floor(0x1000 + Math.random() * 0xefff)
      .toString(16)
      .toUpperCase()
    this.chimeraSeed = `SEED #${seedHex}`
    this.chimeraMixLabel = ALL_ARCHETYPES.map(
      (a) => `${ARCHETYPE_LABELS[a]} ${String(counts[a]).padStart(2, '0')}`,
    ).join(' · ')

    this.emitStats()
  }

  public setBloom(normalizedBloom: number): void {
    this.bloomTarget = THREE.MathUtils.clamp(normalizedBloom, 0, 1)
  }

  public setAutoRotate(enabled: boolean): void {
    this.rig.controls.autoRotate = enabled
  }

  /**
   * Synchronously renders a fresh frame and captures a crisp UI-free PNG data URL.
   */
  public captureSnapshotDataUrl(): string {
    this.post.composer.render()
    return this.renderer.domElement.toDataURL('image/png')
  }

  private emitStats(): void {
    if (!this.callbacks.onStatsChange) return
    this.callbacks.onStatsChange({
      vertices: this.model.totalVertices,
      petals: this.model.petals.length,
      activeParticles: this.particles.getActiveCount(this.activeStyle, this.model.surfaceCloudCount),
      chimeraSeed: this.chimeraSeed,
      chimeraMixLabel: this.chimeraMixLabel,
    })
  }

  private readonly handleControlsStart = (): void => {
    // Immediately yield full control to OrbitControls (zero camera tug-of-war even mid-morph!)
    this.rig.cancelFlight()
    this.callbacks.onUserCameraStart?.()
  }

  private readonly handleControlsEnd = (): void => {
    this.callbacks.onUserCameraEnd?.()
  }

  private readonly handlePointerMove = (e: PointerEvent): void => {
    this.pointerTargetX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1
    this.pointerTargetY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1
  }

  private readonly handleResize = (): void => {
    if (this.disposed) return
    const width = Math.max(1, this.container.clientWidth || window.innerWidth)
    const height = Math.max(1, this.container.clientHeight || window.innerHeight)
    const pixelRatio = this.isSoftwareRenderer ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)

    this.rig.camera.aspect = width / height
    this.rig.camera.updateProjectionMatrix()

    this.renderer.setPixelRatio(pixelRatio)
    this.renderer.setSize(width, height, false)

    this.post.composer.setPixelRatio(pixelRatio)
    this.post.composer.setSize(width, height)
    this.post.bloomPass.resolution.set(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5)))
    this.materials.uniforms.uPixelRatio.value = pixelRatio
    this.cosmicBackdrop.setPixelRatio(pixelRatio)
    this.particles.setPixelRatio(pixelRatio)
    this.shockwave.setPixelRatio(pixelRatio)
  }

  private readonly renderFrame = (dt: number): void => {
    this.elapsed += dt

    this.updateScene(dt)
    this.rig.controls.update()
    // Update sky dome & camera-aligned backlight halo right after controls.update() for zero orbit lag
    this.cosmicBackdrop.update(dt, this.elapsed, this.activeStyle, this.rig.camera, this.rig.controls.target)
    this.post.composer.render()
  }

  private updateScene(dt: number): void {
    const def = STYLES[this.activeStyle]
    const lerpSlow = 1 - Math.exp(-dt * 3.6)
    const lerpMed = 1 - Math.exp(-dt * 5.4)
    const lerpFast = 1 - Math.exp(-dt * 11.5)
    const lerpBloom = 1 - Math.exp(-dt * 7.2)
    const cleanupStep = dt / 0.18 // Guaranteed <=0.18s smooth fade on cross-mode interruption

    const u = this.materials.uniforms
    u.uTime.value = this.elapsed

    // Advance unified transition clock
    if (this.morphActive) {
      this.morphElapsed += dt
    } else if (this.morphElapsed < 10) {
      this.morphElapsed = Math.min(10, this.morphElapsed + dt)
    }

    const mode = this.activeMorphMode
    const t = this.morphElapsed
    const timeScale = this.morphDuration / BASE_MODE_DURATIONS[mode]
    const morphNorm = this.morphActive ? THREE.MathUtils.clamp(t / this.morphDuration, 0, 1) : 1

    // 0. Deferred scene.environment swap right at each mode's visual climax
    if (this.pendingEnvStyle !== null) {
      this.envSwapDelay -= dt
      if (this.envSwapDelay <= 0) {
        this.applyEnvForStyle(this.pendingEnvStyle)
        this.pendingEnvStyle = null
      }
    }

    // 1. Cinematic Showcase spherical camera flight + Mode-specific Dolly-Zoom FOV breathing
    const fovAmp = this.morphIsShuffle ? 0.65 : 1.0
    const targetFov = this.morphActive ? evaluateModeFov(mode, morphNorm, fovAmp) : BASE_FOV
    this.rig.update(dt, targetFov, lerpFast)

    // 2. Background, fog, HDR exposure, dark-mode Bloom Swell (+0.46), Chromatic (0.0068), Exposure Surge (+0.22) & Anamorphic Flare (0.38)
    this.bgColorCurrent.lerp(this.bgColorTarget, lerpSlow)
    this.fog.color.copy(this.bgColorCurrent)
    this.fog.density += (def.fogDensity - this.fog.density) * lerpSlow

    this.renderer.toneMappingExposure += (def.exposure - this.renderer.toneMappingExposure) * lerpSlow
    this.post.bloomPass.threshold += (def.bloomThreshold - this.post.bloomPass.threshold) * lerpSlow
    this.post.bloomPass.radius += (def.bloomRadius - this.post.bloomPass.radius) * lerpSlow

    // Compute per-mode climax envelope (~0.45s bright burst centered on swap peak)
    let climaxEnv = 0
    let swellEnv = 0
    let climaxMul = 1.0
    if (this.morphActive) {
      let cStart = 0.34 * timeScale
      let cEnd = 0.8 * timeScale
      if (mode === 'phase_burn') {
        cStart = 0.28 * timeScale
        cEnd = 0.78 * timeScale
      } else if (mode === 'laser_print') {
        cStart = 0.56 * timeScale
        cEnd = 1.02 * timeScale
      } else if (mode === 'counter_vortex') {
        cStart = 0.44 * timeScale
        cEnd = 0.9 * timeScale
      } else if (mode === 'singularity') {
        cStart = 0.72 * timeScale
        cEnd = 1.2 * timeScale
        climaxMul = 1.15
      } else if (mode === 'constellation') {
        cStart = 0.52 * timeScale
        cEnd = 1.08 * timeScale
        climaxMul = 0.88
      } else if (mode === 'cascade') {
        cStart = 0.66 * timeScale
        cEnd = 1.18 * timeScale
        climaxMul = 0.65
      } else if (mode === 'rift_fold') {
        cStart = 0.58 * timeScale
        cEnd = 1.02 * timeScale
        climaxMul = 1.14
      }
      if (t > cStart && t < cEnd) {
        climaxEnv = Math.pow(Math.sin(((t - cStart) / (cEnd - cStart)) * Math.PI), 1.3) * climaxMul
      }

      const swStart = 0.14 * timeScale
      const swEnd = this.morphDuration * 0.82
      if (t > swStart && t < swEnd) {
        swellEnv = Math.sin(((t - swStart) / (swEnd - swStart)) * Math.PI)
      }
    }

    const bloomSwell = def.isLight ? 0.0 : swellEnv * (this.morphIsShuffle ? 0.28 : 0.46)
    const targetBloomStrength = def.bloomStrength + bloomSwell
    this.post.bloomPass.strength += (targetBloomStrength - this.post.bloomPass.strength) * lerpMed

    const targetChromatic = Math.min(0.0076, climaxEnv * (this.morphIsShuffle ? 0.0044 : 0.0068))
    this.chromaticCurrent += (targetChromatic - this.chromaticCurrent) * lerpFast
    if (targetChromatic === 0 && this.chromaticCurrent < 0.00004) this.chromaticCurrent = 0

    // Exposure Surge & Anamorphic Horizontal Streak: strictly 0.0 in light 01 CELADON mode!
    const targetExposureSurge = def.isLight
      ? 0.0
      : Math.min(0.25, climaxEnv * (this.morphIsShuffle ? 0.13 : 0.22))
    this.exposureSurgeCurrent += (targetExposureSurge - this.exposureSurgeCurrent) * lerpFast
    if (targetExposureSurge === 0 && this.exposureSurgeCurrent < 0.0004) this.exposureSurgeCurrent = 0

    const targetFlare = def.isLight ? 0.0 : Math.min(0.44, climaxEnv * (this.morphIsShuffle ? 0.24 : 0.38))
    this.flareStrengthCurrent += (targetFlare - this.flareStrengthCurrent) * lerpFast
    if (targetFlare === 0 && this.flareStrengthCurrent < 0.0015) this.flareStrengthCurrent = 0

    this.post.cinematicPass.uniforms['uChromatic'].value = this.chromaticCurrent
    this.post.cinematicPass.uniforms['uExposureSurge'].value = this.exposureSurgeCurrent
    this.post.cinematicPass.uniforms['uFlareStrength'].value = this.flareStrengthCurrent

    // 3. Mode-specific global shader & 3D FX suite drivers (+ <=0.18s interruption cleanup)
    let laserApexFlash = 0
    let laserPrintRain = 0
    let singCharge = 0
    let singBurst = 0
    let constOrbit = 0

    if (this.morphActive && mode === 'phase_burn') {
      const inEnv = THREE.MathUtils.clamp((t - 0.08 * timeScale) / (0.12 * timeScale), 0, 1)
      const outEnv = 1.0 - THREE.MathUtils.clamp((t - 1.12 * timeScale) / (0.36 * timeScale), 0, 1)
      this.phaseActiveLive = inEnv * outEnv
      const rU = THREE.MathUtils.clamp((t - 0.12 * timeScale) / (1.1 * timeScale), 0, 1)
      this.phaseRadiusLive = easeInOutQuad(rU) * 4.3
    } else if (this.phaseActiveLive > 0) {
      this.phaseActiveLive = Math.max(0, this.phaseActiveLive - cleanupStep)
      this.phaseRadiusLive += dt * 2.4
    }
    u.uPhaseActive.value = this.phaseActiveLive
    u.uPhaseRadius.value = this.phaseRadiusLive
    this.shockwave.setPhaseState(this.phaseActiveLive, this.phaseRadiusLive)

    if (this.morphActive && mode === 'laser_print') {
      const fadeIn = THREE.MathUtils.clamp(t / (0.08 * timeScale), 0, 1)
      const fadeOut = 1.0 - THREE.MathUtils.clamp((t - 1.46 * timeScale) / (0.14 * timeScale), 0, 1)
      this.scanActiveLive = fadeIn * fadeOut

      if (t < 0.64 * timeScale) {
        const upT = t / (0.64 * timeScale)
        this.scanYLive = THREE.MathUtils.lerp(-1.6, 2.4, upT)
        this.laserHoloBoostLive = Math.min(1.0, this.laserHoloBoostLive + dt * 3.4)
      } else if (t < 0.8 * timeScale) {
        this.scanYLive = 2.4
        const apexU = (t - 0.64 * timeScale) / (0.16 * timeScale)
        laserApexFlash = Math.sin(apexU * Math.PI)
        this.laserHoloBoostLive = 1.0
      } else {
        const dnT = THREE.MathUtils.clamp((t - 0.8 * timeScale) / (0.75 * timeScale), 0, 1)
        this.scanYLive = THREE.MathUtils.lerp(2.4, -1.6, dnT)
        laserPrintRain = Math.sin(Math.min(1, dnT) * Math.PI)
        this.laserHoloBoostLive = 1.0 - easeInOutCubic(dnT)
      }
    } else {
      if (this.scanActiveLive > 0) {
        this.scanActiveLive = Math.max(0, this.scanActiveLive - cleanupStep)
      }
      if (this.laserHoloBoostLive > 0) {
        this.laserHoloBoostLive = Math.max(0, this.laserHoloBoostLive - cleanupStep)
      }
    }
    u.uScanActive.value = this.scanActiveLive
    u.uScanY.value = this.scanYLive
    this.shockwave.setLaserState(this.scanActiveLive, this.scanYLive, laserApexFlash, laserPrintRain)

    if (this.morphActive && mode === 'singularity') {
      if (t > 0.52 * timeScale && t < 0.8 * timeScale) {
        singCharge = Math.sin(THREE.MathUtils.clamp((t - 0.52 * timeScale) / (0.28 * timeScale), 0, 1) * Math.PI)
      }
      if (t >= 0.78 * timeScale) {
        singBurst = THREE.MathUtils.clamp((t - 0.78 * timeScale) / (0.86 * timeScale), 0, 1)
      }
      this.shockwave.setSingularityState(morphNorm, singCharge, singBurst)
    }

    if (this.morphActive && mode === 'constellation') {
      const constGrow = easeInOutCubic(THREE.MathUtils.clamp(t / (0.48 * timeScale), 0, 1))
      if (t >= 0.52 * timeScale && t < 1.08 * timeScale) {
        constOrbit = easeInOutCubic((t - 0.52 * timeScale) / (0.56 * timeScale)) * 0.42
      } else if (t >= 1.08 * timeScale) {
        constOrbit = 0.42
      }
      const sweepU = THREE.MathUtils.clamp((t - 0.52 * timeScale) / (0.55 * timeScale), 0, 1)
      const sweepLon = sweepU * TWO_PI
      const sweepActive =
        t >= 0.5 * timeScale && t <= 1.12 * timeScale
          ? Math.sin(THREE.MathUtils.clamp((t - 0.5 * timeScale) / (0.62 * timeScale), 0, 1) * Math.PI)
          : 0
      const dissolve = THREE.MathUtils.clamp((t - 1.06 * timeScale) / (0.56 * timeScale), 0, 1)
      this.shockwave.setConstellationState(
        this.model.flowerHead.rotation.y + constOrbit,
        constGrow,
        sweepLon,
        sweepActive,
        dissolve,
      )
    }

    if (this.morphActive && mode === 'cascade') {
      const mistSurge =
        t > 0.5 * timeScale && t < 1.66 * timeScale
          ? Math.sin(THREE.MathUtils.clamp((t - 0.5 * timeScale) / (1.16 * timeScale), 0, 1) * Math.PI)
          : 0
      const risePhase = THREE.MathUtils.clamp((t - 0.68 * timeScale) / (1.02 * timeScale), 0, 1)
      this.shockwave.setCascadeState(morphNorm, mistSurge, risePhase)
    }

    if (this.morphActive && mode === 'rift_fold') {
      let riftOpen = 0
      if (t < 0.46 * timeScale) {
        riftOpen = easeInOutCubic(t / (0.46 * timeScale))
      } else if (t < 1.06 * timeScale) {
        riftOpen = 1.0
      } else {
        riftOpen = 1.0 - easeInOutCubic(THREE.MathUtils.clamp((t - 1.06 * timeScale) / (0.18 * timeScale), 0, 1))
      }
      const riftClimax =
        t > 0.56 * timeScale && t < 0.96 * timeScale
          ? Math.sin(THREE.MathUtils.clamp((t - 0.56 * timeScale) / (0.4 * timeScale), 0, 1) * Math.PI)
          : 0
      const riftClose = THREE.MathUtils.clamp((t - 1.06 * timeScale) / (0.54 * timeScale), 0, 1)
      this.shockwave.setRiftState(this.model.flowerHead.rotation.y, riftOpen, riftClimax, riftClose)
    }

    // 4. Heart energy shared by the light and flower materials
    let heartCharge = 0
    if (this.morphActive) {
      if (mode === 'orbital') {
        const s0Dur = 0.28 * timeScale
        if (t < s0Dur) {
          heartCharge = Math.sin((t / s0Dur) * Math.PI) * 1.75
        } else {
          const gStart = 0.9 * timeScale
          const gDur = 0.36 * timeScale
          if (t > gStart && t < gStart + gDur) {
            heartCharge = Math.sin(((t - gStart) / gDur) * Math.PI) * 1.4
          }
        }
      } else if (mode === 'phase_burn') {
        if (t < 0.42 * timeScale) {
          heartCharge = Math.sin((t / (0.42 * timeScale)) * Math.PI) * 2.4
        }
      } else if (mode === 'laser_print') {
        heartCharge = laserApexFlash * 1.6
      } else if (mode === 'counter_vortex') {
        heartCharge = climaxEnv * 1.5
      } else if (mode === 'singularity') {
        heartCharge = singCharge * 2.8 + Math.sin(Math.min(1, singBurst * 2.4) * Math.PI) * 2.2
      } else if (mode === 'constellation') {
        heartCharge = climaxEnv * 1.35
      } else if (mode === 'cascade') {
        heartCharge = climaxEnv * 1.25
      } else if (mode === 'rift_fold') {
        heartCharge = climaxEnv * 2.1
      }
      if (def.isLight) heartCharge *= 0.28
    }

    // 5. Cursor-following specular fill light + deep-space camera-aligned backlight rim
    this.pointerX += (this.pointerTargetX - this.pointerX) * lerpMed
    this.pointerY += (this.pointerTargetY - this.pointerY) * lerpMed

    this.lights.update(
      this.activeStyle, this.rig, this.pointerX, this.pointerY,
      this.elapsed, this.bloomCurrent, heartCharge, lerpSlow, lerpMed, lerpFast,
    )

    // 6. Shader overlay weights (including laser_print temporary holographic skeleton boost)
    const targetWire = Math.max(def.wireframeOpacity, this.laserHoloBoostLive * (def.isLight ? 0.34 : 0.56))
    const targetCloud = Math.max(def.pointCloudOpacity, this.laserHoloBoostLive * (def.isLight ? 0.52 : 0.92))
    const overlayLerp = this.laserHoloBoostLive > 0.01 ? lerpFast : lerpSlow
    u.uWireframeOpacity.value += (targetWire - u.uWireframeOpacity.value) * overlayLerp
    u.uPointCloudOpacity.value += (targetCloud - u.uPointCloudOpacity.value) * overlayLerp
    u.uPolarRingOpacity.value += (def.polarRingsOpacity - u.uPolarRingOpacity.value) * lerpSlow
    u.uMercuryWaveAmp.value += (def.mercuryWaveAmp - u.uMercuryWaveAmp.value) * lerpSlow

    const ringOp = u.uPolarRingOpacity.value
    this.polarRingsGroup.visible = ringOp > 0.008
    if (this.polarRingsGroup.visible) {
      this.materials.polarRingOuter.opacity = ringOp * 0.44
      this.materials.polarRingInner.opacity = ringOp * 0.3
      this.polarRingOuter.rotation.y = this.elapsed * 0.14
      this.polarRingInner.rotation.y = -this.elapsed * 0.22
    }

    // 7. Anatomy material smooth lerp
    updateAnatomy(
      this.materials, this.model, this.activeStyle, this.elapsed,
      this.laserHoloBoostLive, heartCharge, lerpSlow, lerpMed, overlayLerp,
    )

    // 8. Global sculpture motion & Stage 0 inward gather contraction
    if (Math.abs(this.morphSpinVel) > 0.001) {
      this.model.flowerHead.rotation.y += this.morphSpinVel * dt
      this.morphSpinVel *= Math.exp(-dt * 2.4)
    } else {
      this.morphSpinVel = 0
    }

    let gatherBloomOffset = 0
    if (this.morphActive) {
      if (mode === 'orbital') {
        const gDur = 0.28 * timeScale
        if (t < gDur) {
          gatherBloomOffset = -0.26 * Math.sin((t / gDur) * Math.PI) * (this.morphIsShuffle ? 0.78 : 1.0)
        }
      } else if (mode === 'phase_burn') {
        const gDur = 0.24 * timeScale
        if (t < gDur) {
          gatherBloomOffset = -0.18 * Math.sin((t / gDur) * Math.PI)
        }
      } else if (mode === 'singularity') {
        const gDur = 0.62 * timeScale
        if (t < gDur) {
          gatherBloomOffset = -0.42 * easeInOutCubic(t / gDur)
        }
      }
    }

    this.model.flowerRig.position.y = 0.36 + Math.sin(this.elapsed * 0.85) * 0.06
    this.model.flowerRig.rotation.z = -this.pointerX * 0.075 + Math.sin(this.elapsed * 0.52) * 0.02
    this.model.flowerRig.rotation.x = this.pointerY * 0.055 + Math.cos(this.elapsed * 0.44) * 0.016

    this.model.stamenGroup.rotation.z = -this.pointerX * 0.05 + Math.sin(this.elapsed * 1.35) * 0.016
    this.model.stamenGroup.rotation.x = this.pointerY * 0.04 + Math.cos(this.elapsed * 1.15) * 0.014

    // 9. Per-Petal Unified 8-Mode Master Choreography Loop
    this.bloomCurrent += (this.bloomTarget - this.bloomCurrent) * lerpBloom
    const effectiveBloom = THREE.MathUtils.clamp(this.bloomCurrent + gatherBloomOffset, 0, 1.08)

    this.morphActive = updatePetals({
      dt, t, timeScale, effectiveBloom, mode, constOrbit, lerpFast,
      petals: this.model.petals,
      materials: this.materials,
      shockwave: this.shockwave,
      morphActive: this.morphActive,
      morphDuration: this.morphDuration,
      morphRadiusScale: this.morphRadiusScale,
      elapsed: this.elapsed,
      pointerX: this.pointerX,
      pointerY: this.pointerY,
      scanYLive: this.scanYLive,
      phaseRadiusLive: this.phaseRadiusLive,
      phaseActiveLive: this.phaseActiveLive,
      armillaryEchoFired: this.armillaryEchoFired,
    })

    // 10. Update 8-Mode 3D Transition FX Suite & GPU atmospheric particle systems
    this.shockwave.update(dt)
    this.particles.update(dt, this.elapsed, this.activeStyle)
  }

  public dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.loop.stop()
    window.removeEventListener('resize', this.handleResize)
    window.removeEventListener('pointermove', this.handlePointerMove)
    this.rig.controls.removeEventListener('start', this.handleControlsStart)
    this.rig.controls.removeEventListener('end', this.handleControlsEnd)

    this.rig.controls.dispose()
    this.cosmicBackdrop.dispose()
    this.shockwave.dispose()
    this.particles.dispose()
    this.materials.dispose()
    this.envs.dispose()
    this.textures.dispose()
    this.model.dispose()

    for (const geo of this.disposableGeometries) {
      geo.dispose()
    }

    this.post.dispose()
    this.renderer.dispose()
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement)
    }
  }
}
