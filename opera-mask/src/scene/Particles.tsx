"use client";

/**
 * 文件作用：渲染环绕面具的金色浮尘与变脸时的墨金粒子爆发。
 *
 * 两组 Points 均使用 BufferGeometry + ShaderMaterial 批量绘制；
 * 浮尘位置由着色器按时间漂移，爆发进度读取 controller.params.burst。
 */

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { MASK_META } from "@/config/masks";
import { SCENE_CONFIG } from "@/config/scene";
import { createSeededRandom } from "@/utils/math";
import type { MaskId } from "@/types/mask";
import type { MaskTransitionController } from "./transitions/maskController";

const AMBIENT_VERTEX = /* glsl */ `
  attribute float aSpeed;
  attribute float aPhase;
  attribute float aSize;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPixelRatio;
  varying float vAlpha;

  void main() {
    float t = uTime * aSpeed + aPhase;
    vec3 p = position;
    p.x += sin(t * 0.6 + aPhase) * 0.35;
    p.y += cos(t * 0.5 + aPhase * 1.7) * 0.45;
    p.z += sin(t * 0.4 + aPhase * 2.3) * 0.3;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float pulse = 0.35 + 0.65 * (0.5 + 0.5 * sin(t * 1.6 + aPhase));
    float depth = 1.0 - smoothstep(5.0, 17.0, -mv.z);
    vAlpha = uOpacity * pulse * mix(0.35, 1.0, depth);
    gl_PointSize = max(1.0, aSize * uPixelRatio * (105.0 / max(0.1, -mv.z)));
  }
`;

const AMBIENT_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = dot(c, c);
    if (d > 0.25 || vAlpha < 0.003) discard;
    float edge = smoothstep(0.25, 0.08, d);
    gl_FragColor = vec4(uColor, vAlpha * edge);
    #include <colorspace_fragment>
  }
`;

const BURST_VERTEX = /* glsl */ `
  attribute float aSpeed;
  attribute float aSwirl;
  attribute float aSize;
  uniform float uBurst;
  uniform float uPixelRatio;
  varying float vAlpha;

  void main() {
    float e = uBurst;
    float angle = e * aSwirl * 2.6;
    vec3 d = normalize(position);
    float ca = cos(angle);
    float sa = sin(angle);
    d.xz = mat2(ca, -sa, sa, ca) * d.xz;
    float radius = 0.42 + e * (1.15 + aSpeed * 2.5);
    vec3 p = d * radius;
    p.y += sin(e * 3.14159) * 0.14 * aSpeed;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float fade = smoothstep(0.015, 0.12, e) * (1.0 - smoothstep(0.55, 0.96, e));
    vAlpha = fade;
    gl_PointSize = max(1.0, aSize * uPixelRatio * (190.0 / max(0.1, -mv.z)));
  }
`;

const BURST_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = dot(c, c);
    if (d > 0.25 || vAlpha < 0.003) discard;
    float edge = smoothstep(0.25, 0.06, d);
    gl_FragColor = vec4(uColor, vAlpha * edge);
    #include <colorspace_fragment>
  }
`;

export type ParticlesProps = {
  controller: MaskTransitionController;
  sceneMaskId: MaskId;
  isMobile: boolean;
  reducedMotion: boolean;
};

export function Particles({ controller, sceneMaskId, isMobile, reducedMotion }: ParticlesProps) {
  const meta = MASK_META[sceneMaskId];
  const ambientCount = isMobile
    ? SCENE_CONFIG.particles.mobileAmbient
    : SCENE_CONFIG.particles.desktopAmbient;
  const burstCount = SCENE_CONFIG.particles.burstCount;

  const ambientGeometry = useMemo(() => {
    const random = createSeededRandom(SCENE_CONFIG.particles.seed);
    const positions = new Float32Array(ambientCount * 3);
    const speeds = new Float32Array(ambientCount);
    const phases = new Float32Array(ambientCount);
    const sizes = new Float32Array(ambientCount);
    const { ambientRadiusMin, ambientRadiusMax } = SCENE_CONFIG.particles;
    for (let i = 0; i < ambientCount; i += 1) {
      const u = random() * 2 - 1;
      const theta = random() * Math.PI * 2;
      const r = Math.sqrt(Math.max(0, 1 - u * u));
      const radius = ambientRadiusMin + random() * (ambientRadiusMax - ambientRadiusMin);
      positions[i * 3] = Math.cos(theta) * r * radius;
      positions[i * 3 + 1] = u * radius * 0.85;
      // 金尘整体放在面具后方，避免大光斑盖住脸谱细节
      positions[i * 3 + 2] = Math.sin(theta) * r * radius - 1.05;
      speeds[i] = 0.35 + random() * 0.65;
      phases[i] = random() * Math.PI * 2;
      sizes[i] = 0.5 + random() * 0.95;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
    geometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    return geometry;
  }, [ambientCount]);

  const burstGeometry = useMemo(() => {
    const random = createSeededRandom(SCENE_CONFIG.particles.seed + 7);
    const positions = new Float32Array(burstCount * 3);
    const speeds = new Float32Array(burstCount);
    const swirls = new Float32Array(burstCount);
    const sizes = new Float32Array(burstCount);
    for (let i = 0; i < burstCount; i += 1) {
      const u = random() * 2 - 1;
      const theta = random() * Math.PI * 2;
      const r = Math.sqrt(Math.max(0, 1 - u * u));
      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = u * 0.8;
      positions[i * 3 + 2] = Math.sin(theta) * r;
      speeds[i] = 0.25 + random() * 0.9;
      swirls[i] = (random() - 0.5) * 2.2;
      sizes[i] = 1.0 + random() * 1.8;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
    geometry.setAttribute("aSwirl", new THREE.BufferAttribute(swirls, 1));
    geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    return geometry;
  }, [burstCount]);

  useEffect(() => {
    return () => {
      ambientGeometry.dispose();
      burstGeometry.dispose();
    };
  }, [ambientGeometry, burstGeometry]);

  const ambientRef = useRef<THREE.Points>(null);
  const ambientMatRef = useRef<THREE.ShaderMaterial>(null);
  const burstRef = useRef<THREE.Points>(null);
  const burstMatRef = useRef<THREE.ShaderMaterial>(null);

  const ambientUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPixelRatio: { value: 1 },
      uColor: { value: new THREE.Color("#ffffff") },
    }),
    [],
  );
  const burstUniforms = useMemo(
    () => ({
      uBurst: { value: 0 },
      uPixelRatio: { value: 1 },
      uColor: { value: new THREE.Color("#ffffff") },
    }),
    [],
  );

  useEffect(() => {
    ambientUniforms.uColor.value.set(meta.colors.spark);
    burstUniforms.uColor.value.set(meta.colors.spark);
  }, [ambientUniforms, burstUniforms, meta.colors.spark]);

  useFrame((state) => {
    const params = controller.params;
    const pixelRatio = state.gl.getPixelRatio();
    const ambientMaterial = ambientMatRef.current;
    const burstMaterial = burstMatRef.current;
    const time = performance.now() / 1000;

    if (ambientMaterial && ambientRef.current) {
      ambientRef.current.visible = params.halo > 0.01;
      ambientMaterial.uniforms.uTime.value = reducedMotion ? time * 0.25 : time;
      ambientMaterial.uniforms.uOpacity.value = params.halo * (reducedMotion ? 0.25 : 0.5);
      ambientMaterial.uniforms.uPixelRatio.value = pixelRatio;
    }
    if (burstMaterial && burstRef.current) {
      burstRef.current.visible = params.burst > 0.004;
      burstMaterial.uniforms.uBurst.value = params.burst;
      burstMaterial.uniforms.uPixelRatio.value = pixelRatio;
    }
  });

  return (
    <>
      <points ref={ambientRef} geometry={ambientGeometry} frustumCulled={false} renderOrder={1}>
        <shaderMaterial
          ref={ambientMatRef}
          vertexShader={AMBIENT_VERTEX}
          fragmentShader={AMBIENT_FRAGMENT}
          uniforms={ambientUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <points ref={burstRef} geometry={burstGeometry} frustumCulled={false} renderOrder={7} visible={false}>
        <shaderMaterial
          ref={burstMatRef}
          vertexShader={BURST_VERTEX}
          fragmentShader={BURST_FRAGMENT}
          uniforms={burstUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </>
  );
}

