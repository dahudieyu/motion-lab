import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'

interface PostSettings {
  bloomStrength: number
  bloomRadius: number
  bloomThreshold: number
  flashHex: THREE.ColorRepresentation
}

export function createPostProcessing(
  renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera,
  width: number, height: number, pixelRatio: number, styleDef: PostSettings,
) {
  // Post-processing with NaN/Inf/firefly sanitizer right before half-res UnrealBloomPass
  const supportsHalfFloatRT = renderer.capabilities.isWebGL2
    ? Boolean(
        renderer.extensions.get('EXT_color_buffer_float') ||
          renderer.extensions.get('EXT_color_buffer_half_float'),
      )
    : Boolean(renderer.extensions.get('EXT_color_buffer_half_float'))

  const rt = new THREE.WebGLRenderTarget(
    Math.max(1, Math.floor(width * pixelRatio)),
    Math.max(1, Math.floor(height * pixelRatio)),
    {
      type: supportsHalfFloatRT ? THREE.HalfFloatType : THREE.UnsignedByteType,
      samples: 0,
    },
  )
  const composer = new EffectComposer(renderer, rt)
  composer.setPixelRatio(pixelRatio)
  composer.setSize(width, height)

  const renderPass = new RenderPass(scene, camera)
  const hdrSanitizePass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      varying vec2 vUv;
      void main() {
        vec4 c = texture2D(tDiffuse, vUv);
        vec3 rgb = c.rgb;
        float rOk = (rgb.r >= 0.0 && rgb.r <= 65000.0) ? rgb.r : 0.0;
        float gOk = (rgb.g >= 0.0 && rgb.g <= 65000.0) ? rgb.g : 0.0;
        float bOk = (rgb.b >= 0.0 && rgb.b <= 65000.0) ? rgb.b : 0.0;
        vec3 safeRgb = min(vec3(rOk, gOk, bOk), vec3(8.5));
        gl_FragColor = vec4(safeRgb, clamp(c.a, 0.0, 1.0));
      }
    `,
  })

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
    styleDef.bloomStrength,
    styleDef.bloomRadius,
    styleDef.bloomThreshold,
  )

  // Cinematic transient post-FX: edge radial chromatic aberration + exposure surge + anamorphic streak
  // (100% single-tap bypass when idle for razor-sharp zero-overhead rest frames)
  const cinematicPass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uChromatic: { value: 0.0 },
      uExposureSurge: { value: 0.0 },
      uFlareStrength: { value: 0.0 },
      uFlareColor: { value: new THREE.Color(styleDef.flashHex) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uChromatic;
      uniform float uExposureSurge;
      uniform float uFlareStrength;
      uniform vec3 uFlareColor;
      varying vec2 vUv;
      void main() {
        if (uChromatic <= 0.00005 && uExposureSurge <= 0.0005 && uFlareStrength <= 0.002) {
          gl_FragColor = texture2D(tDiffuse, vUv);
          return;
        }
        vec3 col;
        float alpha;
        if (uChromatic > 0.00005) {
          vec2 dir = vUv - vec2(0.5);
          float dist = length(dir);
          float edgeMask = smoothstep(0.16, 0.76, dist);
          vec2 radial = dir / max(dist, 0.0001);
          float shift = uChromatic * edgeMask;
          vec2 pushUv = clamp(vUv - dir * (shift * 1.15), vec2(0.001), vec2(0.999));
          vec2 uvR = clamp(pushUv + radial * shift, vec2(0.001), vec2(0.999));
          vec2 uvB = clamp(pushUv - radial * shift, vec2(0.001), vec2(0.999));
          float r = texture2D(tDiffuse, uvR).r;
          vec4 gSample = texture2D(tDiffuse, pushUv);
          float b = texture2D(tDiffuse, uvB).b;
          col = vec3(r, gSample.g, b);
          alpha = gSample.a;
        } else {
          vec4 baseSample = texture2D(tDiffuse, vUv);
          col = baseSample.rgb;
          alpha = baseSample.a;
        }

        // Transient cinematic exposure surge on dark-mode transition climax
        col *= (1.0 + uExposureSurge);

        // Silky centered horizontal anamorphic lens streak passing through the flower heart
        if (uFlareStrength > 0.002) {
          float dy = abs(vUv.y - 0.51);
          float dx = abs(vUv.x - 0.5);
          float wideStreak = exp(-dy * 26.0) * exp(-dx * 3.1);
          float coreStreak = exp(-dy * 88.0) * exp(-dx * 1.95);
          float coreBloom = exp(-(dx * dx * 18.0 + dy * dy * 42.0));
          float flareMask = wideStreak * 0.55 + coreStreak * 0.85 + coreBloom * 0.35;
          col += uFlareColor * flareMask * uFlareStrength;
        }

        gl_FragColor = vec4(col, alpha);
      }
    `,
  })

  const outputPass = new OutputPass()
  composer.addPass(renderPass)
  composer.addPass(hdrSanitizePass)
  composer.addPass(bloomPass)
  composer.addPass(cinematicPass)
  composer.addPass(outputPass)

  return {
    composer, bloomPass, cinematicPass,
    dispose() {
      for (const pass of composer.passes) pass.dispose()
      composer.dispose()
    },
  }
}
