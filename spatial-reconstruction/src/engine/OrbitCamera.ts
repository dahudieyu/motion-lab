import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { easeInOutCubic } from './motion'

interface CameraPreset {
  position: readonly [number, number, number]
  target: readonly [number, number, number]
}

interface CameraFlightState {
  elapsed: number
  duration: number
  startSpherical: THREE.Spherical
  endSpherical: THREE.Spherical
  deltaTheta: number
  startTarget: THREE.Vector3
  endTarget: THREE.Vector3
}

export class OrbitCamera {
  readonly camera: THREE.PerspectiveCamera
  readonly controls: OrbitControls
  private readonly tmpVec = new THREE.Vector3()
  private readonly tmpSpherical = new THREE.Spherical()
  private cameraFlight: CameraFlightState | null = null

  constructor(canvas: HTMLCanvasElement, aspect: number, preset: CameraPreset, initialAutoRotate: boolean, fov: number) {
    this.camera = new THREE.PerspectiveCamera(fov, aspect, 0.1, 120)
    this.camera.position.set(...preset.position)

    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.055
    this.controls.enablePan = false
    this.controls.minDistance = 3.8
    this.controls.maxDistance = 12.2
    this.controls.minPolarAngle = 0.16
    this.controls.maxPolarAngle = Math.PI * 0.78
    this.controls.autoRotate = initialAutoRotate
    this.controls.autoRotateSpeed = 0.58
    this.controls.target.set(...preset.target)
    this.controls.update()
  }

  public flyToCameraPreset(preset: CameraPreset, duration = 1.75): void {
    const startTarget = this.controls.target.clone()
    const endTarget = new THREE.Vector3(...preset.target)

    const startOffset = this.camera.position.clone().sub(startTarget)
    const endOffset = new THREE.Vector3(...preset.position).sub(endTarget)

    const startSpherical = new THREE.Spherical().setFromVector3(startOffset)
    const endSpherical = new THREE.Spherical().setFromVector3(endOffset)

    // Shortest signed azimuth arc around Y so camera never whips 300+ deg
    let deltaTheta = endSpherical.theta - startSpherical.theta
    while (deltaTheta > Math.PI) deltaTheta -= Math.PI * 2
    while (deltaTheta < -Math.PI) deltaTheta += Math.PI * 2

    this.cameraFlight = {
      elapsed: 0,
      duration,
      startSpherical,
      endSpherical,
      deltaTheta,
      startTarget,
      endTarget,
    }
  }

  cancelFlight(): void {
    this.cameraFlight = null
  }

  update(dt: number, targetFov: number, lerpFast: number): void {
    if (this.cameraFlight) {
      this.cameraFlight.elapsed += dt
      const rawT = Math.min(1, this.cameraFlight.elapsed / this.cameraFlight.duration)
      const e = easeInOutCubic(rawT)

      const s0 = this.cameraFlight.startSpherical
      const s1 = this.cameraFlight.endSpherical
      this.tmpSpherical.set(
        THREE.MathUtils.lerp(s0.radius, s1.radius, e),
        THREE.MathUtils.lerp(s0.phi, s1.phi, e),
        s0.theta + this.cameraFlight.deltaTheta * e,
      )
      this.controls.target.lerpVectors(this.cameraFlight.startTarget, this.cameraFlight.endTarget, e)
      this.tmpVec.setFromSpherical(this.tmpSpherical)
      this.camera.position.copy(this.controls.target).add(this.tmpVec)

      if (rawT >= 1) {
        this.cameraFlight = null
      }
    }

    if (Math.abs(this.camera.fov - targetFov) > 0.005) {
      this.camera.fov += (targetFov - this.camera.fov) * lerpFast
      if (Math.abs(this.camera.fov - targetFov) <= 0.005) {
        this.camera.fov = targetFov
      }
      this.camera.updateProjectionMatrix()
    }
  }
}
