import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { MeshBasicMaterial } from 'three'
import { createJiti } from 'jiti'

const jiti = createJiti(import.meta.url)
const { FlowerModel } = await jiti.import('../src/flora/scene/geometry/FlowerModel.ts')
const { preparePetals } = await jiti.import('../src/flora/scene/animation/preparePetals.ts')
const { updatePetals } = await jiti.import('../src/flora/scene/animation/updatePetals.ts')
const { BASE_MODE_DURATIONS, SHUFFLE_MODE_DURATIONS, evaluateModeFov } = await jiti.import('../src/flora/scene/animation/motionProfile.ts')

const materials = {
  petals: { celadon: new MeshBasicMaterial(), magma: new MeshBasicMaterial() },
  uniforms: {
    uWireframeOpacity: { value: 0 },
    uPointCloudOpacity: { value: 0 },
    uPetalFlash: { value: new Float32Array(40) },
  },
}
const model = new FlowerModel(materials)
const { petals } = model
after(() => {
  model.dispose()
  for (const material of Object.values(materials.petals)) material.dispose()
})

function start(mode, durations, target) {
  const morphDuration = durations[mode]
  const timeScale = morphDuration / BASE_MODE_DURATIONS[mode]
  preparePetals(petals, 0.7, mode, timeScale, 1, () => target)
  return {
    mode, timeScale, morphDuration, petals, materials,
    dt: 1 / 60, effectiveBloom: 0.7, morphActive: true, morphRadiusScale: 1,
    pointerX: -0.4, pointerY: 0.2, lerpFast: 0.17, constOrbit: 0.2,
    armillaryEchoFired: [false, false, false],
    shockwave: { triggerArmillaryEcho() {} },
  }
}

function step(frame, t) {
  const u = Math.min(1, t / frame.morphDuration)
  assert.ok(Number.isFinite(evaluateModeFov(frame.mode, u, 1)))
  frame.t = frame.elapsed = t
  frame.scanYLive = 3 - 5 * u
  frame.phaseActiveLive = 1 - u
  frame.phaseRadiusLive = 4 * u
  frame.morphActive = updatePetals(frame)
  for (const p of petals) {
    assert.ok(p.pivot.position.toArray().every(Number.isFinite))
    assert.ok(p.tiltGroup.quaternion.toArray().every(Number.isFinite))
    assert.ok(p.tiltGroup.scale.x > 0)
  }
}

const modes = Object.keys(BASE_MODE_DURATIONS)
for (const [index, mode] of modes.entries()) {
  test(mode + ' completes after interrupting another motion', () => {
    assert.equal(petals.length, 40)
    for (const durations of [BASE_MODE_DURATIONS, SHUFFLE_MODE_DURATIONS]) {
      const previous = start(modes[(index + 1) % modes.length], durations, 'celadon')
      step(previous, previous.morphDuration * 0.43)
      const frame = start(mode, durations, 'magma')
      for (const p of petals) {
        assert.equal(p.startX, p.scatterX)
        assert.equal(p.startY, p.scatterY)
        assert.equal(p.startScale, p.petalScale)
      }
      for (let i = 0; i < 150 && frame.morphActive; i++) step(frame, i * frame.dt)
      assert.equal(frame.morphActive, false)
      for (const p of petals) {
        assert.equal(p.mesh.material, materials.petals.magma)
        assert.equal(p.pendingArchetype, null)
        assert.equal(p.petalScale, 1)
        for (const k of ['scatterX','scatterY','scatterZ','scatterR','orbitAngle','flipAngle','yawOffset','scatterPitch','scatterRoll']) {
          assert.equal(p[k], 0)
        }
      }
    }
  })
}
