import * as THREE from 'three'

export function createRenderer(container: HTMLElement, exposure: number, canvasId: string) {
  const width = Math.max(1, container.clientWidth || window.innerWidth)
  const height = Math.max(1, container.clientHeight || window.innerHeight)

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  })

  const gl = renderer.getContext()
  const debugExt = gl.getExtension('WEBGL_debug_renderer_info')
  const rendererInfo = debugExt
    ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) ?? '')
    : String(gl.getParameter(gl.RENDERER) ?? '')
  const isSoftwareRenderer = /swiftshader|llvmpipe|lavapipe|microsoft basic render/i.test(rendererInfo)

  const pixelRatio = isSoftwareRenderer ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)

  renderer.setPixelRatio(pixelRatio)
  renderer.setSize(width, height, false)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = exposure
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.transmissionResolutionScale = 0.35

  const canvas = renderer.domElement
  canvas.id = canvasId
  canvas.style.width = '100%'
  canvas.style.height = '100%'
  canvas.style.display = 'block'
  container.appendChild(canvas)
  return { renderer, canvas, isSoftwareRenderer, pixelRatio, width, height }
}
