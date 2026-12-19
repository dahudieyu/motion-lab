"use client";

/**
 * 文件作用：渲染可旋转的戏曲面具主体：漆面贴图、背壳、金色包边、描金线、额饰与光晕。
 *
 * 职责：
 * - 用参数曲面几何 + 程序化脸谱贴图呈现四面原创脸谱。
 * - 在 useFrame 中读取 controller.params 更新旋转、缩放、透明度、描金与闪光。
 * - 自动旋转只累加自己的旋转角，不写回任何动画参数。
 */

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ANIMATION_CONFIG } from "@/config/animation";
import { MASK_META } from "@/config/masks";
import { SCENE_CONFIG } from "@/config/scene";
import type { MaskId } from "@/types/mask";
import { createMaskGeometries } from "./geometry/maskShape";
import { createGlowTexture, createMaskTextures } from "./maskTextures";
import type { MaskTransitionController } from "./transitions/maskController";

export type MaskCoreProps = {
  controller: MaskTransitionController;
  sceneMaskId: MaskId;
  autoRotate: boolean;
  reducedMotion: boolean;
};

export function MaskCore({ controller, sceneMaskId, autoRotate, reducedMotion }: MaskCoreProps) {
  const meta = MASK_META[sceneMaskId];
  const geometries = useMemo(() => createMaskGeometries(), []);
  const textures = useMemo(() => createMaskTextures(), []);
  const glowTexture = useMemo(() => createGlowTexture(), []);

  useEffect(
    () => () => {
      geometries.surface.dispose();
      geometries.back.dispose();
      geometries.side.dispose();
      geometries.rim.dispose();
      geometries.gild.dispose();
      Object.values(textures).forEach((texture) => texture.dispose());
      glowTexture.dispose();
    },
    [geometries, textures, glowTexture],
  );

  const groupRef = useRef<THREE.Group>(null);
  const rotationRef = useRef(-0.16);
  const maskMaterialRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const backMaterialRef = useRef<THREE.MeshStandardMaterial>(null);
  const sideMaterialRef = useRef<THREE.MeshStandardMaterial>(null);
  const rimMaterialRef = useRef<THREE.MeshStandardMaterial>(null);
  const gildMaterialRef = useRef<THREE.LineBasicMaterial>(null);
  const gildRef = useRef<THREE.LineSegments>(null);
  const glowSpriteRef = useRef<THREE.Sprite>(null);
  const glowMaterialRef = useRef<THREE.SpriteMaterial>(null);
  const flashRingRef = useRef<THREE.Mesh>(null);
  const flashRingMaterialRef = useRef<THREE.MeshBasicMaterial>(null);

  useFrame((_, rawDelta) => {
    const group = groupRef.current;
    const maskMaterial = maskMaterialRef.current;
    if (!group || !maskMaterial) return;

    const params = controller.params;
    const delta = Math.min(rawDelta, 0.1);
    if (autoRotate) rotationRef.current += delta * ANIMATION_CONFIG.autoRotateSpeed;

    const time = performance.now() / 1000;
    const floatY = reducedMotion ? 0 : Math.sin(time * 0.7) * 0.035;
    const swayX = reducedMotion ? 0 : Math.sin(time * 0.42) * 0.035;
    const swayZ = reducedMotion ? 0 : Math.sin(time * 0.33 + 1) * 0.018;

    group.position.y = SCENE_CONFIG.geometry.modelY + floatY;
    group.rotation.set(
      swayX,
      rotationRef.current + params.introSpin + params.flip * Math.PI * 2,
      swayZ,
    );
    group.scale.setScalar(params.scale);

    const opacity = params.maskOpacity;
    maskMaterial.opacity = opacity;
    maskMaterial.emissiveIntensity = 0.02 + params.gild * 0.06 + params.flash * 0.45;

    if (backMaterialRef.current) backMaterialRef.current.opacity = opacity;
    if (sideMaterialRef.current) sideMaterialRef.current.opacity = opacity;
    if (rimMaterialRef.current) {
      rimMaterialRef.current.opacity = opacity;
      rimMaterialRef.current.emissiveIntensity = 0.18 + params.gild * 0.5 + params.flash * 1.25;
    }
    if (gildMaterialRef.current && gildRef.current) {
      gildMaterialRef.current.opacity = params.gild * 0.68 * opacity;
      gildRef.current.visible = params.gild > 0.008;
    }
    if (glowSpriteRef.current && glowMaterialRef.current) {
      const glowScale = 3.7 + params.flash * 2.1 + params.gild * 0.25;
      glowSpriteRef.current.scale.set(glowScale, glowScale, 1);
      glowMaterialRef.current.opacity = params.halo * (0.22 + params.flash * 0.58);
    }
    if (flashRingRef.current && flashRingMaterialRef.current) {
      flashRingRef.current.visible = params.flash > 0.004;
      flashRingRef.current.scale.setScalar(1 + params.flash * 0.55);
      flashRingMaterialRef.current.opacity = params.flash * 0.8;
    }
  });

  return (
    <>
      {/* 面具背后的柔和光晕 */}
      <sprite ref={glowSpriteRef} position={[0, 0.02, -0.75]} scale={[3.7, 3.7, 1]} renderOrder={0}>
        <spriteMaterial
          ref={glowMaterialRef}
          map={glowTexture}
          color={meta.colors.aura}
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>

      <group ref={groupRef} position={[0, SCENE_CONFIG.geometry.modelY, 0]}>
        {/* 正面漆面脸谱：alphaTest 配合贴图透明区域形成真实双眼镂空 */}
        <mesh geometry={geometries.surface} renderOrder={2}>
          <meshPhysicalMaterial
            ref={maskMaterialRef}
            map={textures[sceneMaskId]}
            color="#ffffff"
            roughness={0.5}
            metalness={0.06}
            clearcoat={0.55}
            clearcoatRoughness={0.36}
            emissive={meta.paint.gold}
            emissiveIntensity={0.02}
            envMapIntensity={0.65}
            alphaTest={0.45}
            transparent
            opacity={0}
          />
        </mesh>

        {/* 背壳：沿法线内缩的暗色漆壳，从背面可见完整背面，从镂空眼处可见内腔 */}
        <mesh geometry={geometries.back} renderOrder={1}>
          <meshStandardMaterial
            ref={backMaterialRef}
            color="#1a110c"
            roughness={0.62}
            metalness={0.05}
            emissive="#0d0806"
            emissiveIntensity={0.35}
            envMapIntensity={0.35}
            side={THREE.DoubleSide}
            transparent
            opacity={0}
          />
        </mesh>

        {/* 侧壁：闭合正面与背面的厚度 */}
        <mesh geometry={geometries.side} renderOrder={1}>
          <meshStandardMaterial
            ref={sideMaterialRef}
            color="#2a1811"
            roughness={0.5}
            metalness={0.18}
            envMapIntensity={0.5}
            side={THREE.DoubleSide}
            transparent
            opacity={0}
          />
        </mesh>

        {/* 沿轮廓的金色包边 */}
        <mesh geometry={geometries.rim} renderOrder={3}>
          <meshStandardMaterial
            ref={rimMaterialRef}
            color={meta.colors.metal}
            metalness={0.78}
            roughness={0.36}
            emissive={meta.colors.metal}
            emissiveIntensity={0.18}
            envMapIntensity={0.9}
            transparent
            opacity={0}
          />
        </mesh>

        {/* 描金线框 */}
        <lineSegments ref={gildRef} geometry={geometries.gild} visible={false} renderOrder={4}>
          <lineBasicMaterial
            ref={gildMaterialRef}
            color={meta.colors.metal}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </lineSegments>

      </group>

      {/* 变脸时的金色冲击光环 */}
      <mesh ref={flashRingRef} position={[0, 0.02, 0.15]} visible={false} renderOrder={6}>
        <torusGeometry args={[1.56, 0.014, 8, 140]} />
        <meshBasicMaterial
          ref={flashRingMaterialRef}
          color={meta.colors.spark}
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </>
  );
}
