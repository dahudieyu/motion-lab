import { TWO_PI } from '../../../engine/motion'
import * as THREE from 'three'
import type { MaterialArchetype } from '../../types/flora'
import type { FloraMaterialLibrary } from '../materials/floraMaterials'
import {
  buildFibonacciLatticeNodes,
  FIBONACCI_LATTICE_RADIUS,
  type FibonacciLatticeNode,
} from '../effects/shockwaveEffect'
import {
  buildPhyllotaxisSpecs,
  buildStamensData,
  createAntherGeometry,
  createCalyxSepalGeometry,
  createPetalGeometry,
  createPetalPointCloudGeometry,
  createPistilGeometry,
  createReceptacleGeometry,
  createStemGeometry,
  mergeIndexedGeometries,
  type PetalSpec,
} from './flowerGeometry'

export interface PetalNode {
  spec: PetalSpec
  pivot: THREE.Group
  tiltGroup: THREE.Group
  mesh: THREE.Mesh
  wireMesh: THREE.Mesh
  points: THREE.Points
  currentArchetype: MaterialArchetype
  pendingArchetype: MaterialArchetype | null
  // Live 3D spatial state (preserved seamlessly on cross-mode rapid clicks)
  scatterR: number
  scatterY: number
  scatterX: number
  scatterZ: number
  orbitAngle: number
  yawOffset: number
  flipAngle: number
  scatterPitch: number
  scatterRoll: number
  petalScale: number
  // Snapshot taken at the start of each morph for zero-jump interruption continuity
  startR: number
  startY: number
  startX: number
  startZ: number
  startOrbit: number
  endOrbit: number
  startYaw: number
  startFlip: number
  startPitch: number
  startRoll: number
  startScale: number
  // Per-petal target spatial coordinates (cylindrical or Cartesian depending on mode)
  targetR: number
  targetY: number
  targetX: number
  targetZ: number
  targetPitch: number
  targetRoll: number
  // Mode-specific trigger coordinates & static geometry metadata
  petalDist: number
  petalPrintY: number
  laserTierLiftY: number
  armillaryTier: 0 | 1 | 2
  wingSign: 1 | -1
  latticeNode: FibonacciLatticeNode
  cascadeDropY: number
  scanLifted: boolean
  burstFlashed: boolean
  // Per-petal staggered schedule (seconds from morph start)
  detachStart: number
  detachEnd: number
  flipStart: number
  flipEnd: number
  returnStart: number
  returnEnd: number
  /** 0..1 wave lift & scale pulse ignited on material swap */
  morphWave: number
  /** 0..1 emissive edge flash ignited on material swap */
  swapFlash: number
  /** 0..1 damped spring blossoming flare triggered on gravitational lock-in */
  landImpulse: number
  /** Multiplier for landFlare (1.0 normal, 1.45 in phase_burn) */
  landAmp: number
  landTriggered: boolean
}

export class FlowerModel {
  readonly flowerRig = new THREE.Group()
  readonly flowerHead = new THREE.Group()
  readonly stamenGroup = new THREE.Group()
  readonly anatomyWireGroup = new THREE.Group()
  readonly petals: PetalNode[] = []
  totalVertices = 0
  surfaceCloudCount = 0
  private readonly disposableGeometries: THREE.BufferGeometry[] = []
  private readonly materials: FloraMaterialLibrary

  constructor(materials: FloraMaterialLibrary) {
    this.materials = materials
    this.flowerRig.position.set(0, 0.36, 0)
    this.flowerRig.add(this.flowerHead)
    this.buildFlowerAnatomy()
  }

  private trackGeometry(geo: THREE.BufferGeometry): THREE.BufferGeometry {
    this.disposableGeometries.push(geo)
    const pos = geo.getAttribute('position')
    if (pos) {
      this.totalVertices += pos.count
    }
    return geo
  }

  private buildFlowerAnatomy(): void {
    // 1. Gently curved botanical stem
    const stemGeo = this.trackGeometry(createStemGeometry())
    const stemMesh = new THREE.Mesh(stemGeo, this.materials.stem)
    this.flowerHead.add(stemMesh)

    // 2. Sculpted receptacle cup + 5 merged calyx sepals
    const recGeo = this.trackGeometry(createReceptacleGeometry())
    const recMesh = new THREE.Mesh(recGeo, this.materials.calyx)
    this.flowerHead.add(recMesh)

    const sepalGeos: THREE.BufferGeometry[] = []
    const sepalMat4 = new THREE.Matrix4()
    const sepalQuat = new THREE.Quaternion()
    const sepalEuler = new THREE.Euler()
    const sepalPos = new THREE.Vector3()
    const unitScale = new THREE.Vector3(1, 1, 1)

    for (let i = 0; i < 5; i++) {
      const sg = createCalyxSepalGeometry(i * 0.37 + 0.12)
      const a = (i / 5) * Math.PI * 2 + 0.3
      sepalPos.set(Math.cos(a) * 0.44, -0.14, Math.sin(a) * 0.44)
      sepalEuler.set(1.72, Math.atan2(Math.cos(a), Math.sin(a)), 0, 'YXZ')
      sepalQuat.setFromEuler(sepalEuler)
      sepalMat4.compose(sepalPos, sepalQuat, unitScale)
      sg.applyMatrix4(sepalMat4)
      sepalGeos.push(sg)
    }
    const mergedSepalsGeo = this.trackGeometry(mergeIndexedGeometries(sepalGeos))
    for (const sg of sepalGeos) sg.dispose()
    const sepalsMesh = new THREE.Mesh(mergedSepalsGeo, this.materials.calyx)
    this.flowerHead.add(sepalsMesh)

    // Subtle cyan wireframe echo over receptacle, calyx sepals, and stem (Telemetry / Chimera)
    const recWire = new THREE.Mesh(recGeo, this.materials.anatomyWireframe)
    recWire.scale.setScalar(1.005)
    const sepalsWire = new THREE.Mesh(mergedSepalsGeo, this.materials.anatomyWireframe)
    sepalsWire.scale.setScalar(1.005)
    const stemWire = new THREE.Mesh(stemGeo, this.materials.anatomyWireframe)
    stemWire.scale.setScalar(1.008)
    this.anatomyWireGroup.add(recWire, sepalsWire, stemWire)
    this.anatomyWireGroup.visible = false
    this.flowerHead.add(this.anatomyWireGroup)

    // 3. Central pistil dome + 28 merged stamen filaments + 28 instanced pole-free anthers
    const pistilGeo = this.trackGeometry(createPistilGeometry())
    const pistilMesh = new THREE.Mesh(pistilGeo, this.materials.pistil)
    this.stamenGroup.add(pistilMesh)

    const stamens = buildStamensData(28)
    const filamentGeos = stamens.map((s) => s.filamentGeo)
    const mergedFilamentsGeo = this.trackGeometry(mergeIndexedGeometries(filamentGeos))
    for (const fg of filamentGeos) fg.dispose()
    const filamentsMesh = new THREE.Mesh(mergedFilamentsGeo, this.materials.filament)
    this.stamenGroup.add(filamentsMesh)

    const antherGeo = this.trackGeometry(createAntherGeometry())
    const antherInstanced = new THREE.InstancedMesh(antherGeo, this.materials.anther, stamens.length)
    const up = new THREE.Vector3(0, 1, 0)
    const q = new THREE.Quaternion()
    const m = new THREE.Matrix4()
    for (let i = 0; i < stamens.length; i++) {
      q.setFromUnitVectors(up, stamens[i].tipDirection)
      m.compose(stamens[i].tipPosition, q, unitScale)
      antherInstanced.setMatrixAt(i, m)
    }
    antherInstanced.instanceMatrix.needsUpdate = true
    this.stamenGroup.add(antherInstanced)
    this.flowerHead.add(this.stamenGroup)

    // 4. 40 high-subdivision petals in strict golden-angle (137.507764 deg) phyllotaxis
    const specs = buildPhyllotaxisSpecs()
    const latticeNodes = buildFibonacciLatticeNodes(specs.length, FIBONACCI_LATTICE_RADIUS)
    for (const spec of specs) {
      const petalGeo = this.trackGeometry(
        createPetalGeometry({
          length: spec.length,
          maxWidth: spec.maxWidth,
          cupDepth: spec.cupDepth,
          inwardCurl: spec.inwardCurl,
          tipReflex: spec.tipReflex,
          seed: spec.seed,
          petalIndex: spec.index,
        }),
      )

      const cloudGeo = createPetalPointCloudGeometry(petalGeo)
      this.disposableGeometries.push(cloudGeo)
      const cloudPos = cloudGeo.getAttribute('position')
      if (cloudPos) {
        this.surfaceCloudCount += cloudPos.count
      }

      const pivot = new THREE.Group()
      pivot.position.set(Math.sin(spec.angle) * spec.radius, spec.yOffset, Math.cos(spec.angle) * spec.radius)
      pivot.rotation.y = spec.angle

      const tiltGroup = new THREE.Group()
      pivot.add(tiltGroup)

      const mesh = new THREE.Mesh(petalGeo, this.materials.petals.celadon)
      const wireMesh = new THREE.Mesh(petalGeo, this.materials.wireframe)
      wireMesh.scale.setScalar(1.003)
      wireMesh.visible = false

      const points = new THREE.Points(cloudGeo, this.materials.pointCloud)
      points.visible = false

      tiltGroup.add(mesh, wireMesh, points)
      this.flowerHead.add(pivot)

      const armillaryTier: 0 | 1 | 2 = spec.tier <= 1 ? 0 : spec.tier === 2 ? 1 : 2
      const wingSign: 1 | -1 = Math.sin(spec.angle) >= 0 ? 1 : -1
      const dropJitter = Math.sin(spec.seed * 31.7 + spec.index * 1.9) * 0.5 + 0.5
      this.petals.push({
        spec,
        pivot,
        tiltGroup,
        mesh,
        wireMesh,
        points,
        currentArchetype: 'celadon',
        pendingArchetype: null,
        scatterR: 0,
        scatterY: 0,
        scatterX: 0,
        scatterZ: 0,
        orbitAngle: 0,
        yawOffset: 0,
        flipAngle: 0,
        scatterPitch: 0,
        scatterRoll: 0,
        petalScale: 1.0,
        startR: 0,
        startY: 0,
        startX: 0,
        startZ: 0,
        startOrbit: 0,
        endOrbit: TWO_PI,
        startYaw: 0,
        startFlip: 0,
        startPitch: 0,
        startRoll: 0,
        startScale: 1.0,
        targetR: 0,
        targetY: 0,
        targetX: 0,
        targetZ: 0,
        targetPitch: 0,
        targetRoll: 0,
        petalDist: 0.35 + (spec.index / 39) * 2.45,
        petalPrintY: 0.4,
        laserTierLiftY: THREE.MathUtils.lerp(0.52, 0.18, spec.tierNorm),
        armillaryTier,
        wingSign,
        latticeNode: latticeNodes[spec.index],
        cascadeDropY: -2.4 - dropJitter * 0.8,
        scanLifted: false,
        burstFlashed: false,
        detachStart: 0.18,
        detachEnd: 0.65,
        flipStart: 0.52,
        flipEnd: 0.76,
        returnStart: 0.96,
        returnEnd: 1.55,
        morphWave: 0,
        swapFlash: 0,
        landImpulse: 0,
        landAmp: 1.0,
        landTriggered: true,
      })
    }
  }

  dispose(): void {
    this.stamenGroup.traverse(node => {
      if (node instanceof THREE.InstancedMesh) node.dispose()
    })
    for (const geometry of this.disposableGeometries) geometry.dispose()
  }
}
