"use client";

/**
 * 文件作用：渲染面具背后的月轮光环、刻度与两侧垂落的珠串飘带。
 */

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { MASK_META } from "@/config/masks";
import { SCENE_CONFIG } from "@/config/scene";
import type { MaskId } from "@/types/mask";
import type { MaskTransitionController } from "./transitions/maskController";

export type OrnamentsProps = {
  controller: MaskTransitionController;
  sceneMaskId: MaskId;
};

/** 外圈刻度线几何。 */
function createTickGeometry(): THREE.BufferGeometry {
  const { ticks, tickInner, tickOuter } = SCENE_CONFIG.halo;
  const positions: number[] = [];
  for (let i = 0; i < ticks; i += 1) {
    const angle = (i / ticks) * Math.PI * 2;
    const long = i % 5 === 0;
    const inner = long ? tickInner + 0.04 : tickInner;
    positions.push(
      Math.cos(angle) * inner, Math.sin(angle) * inner, 0,
      Math.cos(angle) * tickOuter, Math.sin(angle) * tickOuter, 0,
    );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

export function Ornaments({ controller, sceneMaskId }: OrnamentsProps) {
  const meta = MASK_META[sceneMaskId];
  const tickGeometry = useMemo(() => createTickGeometry(), []);
  useEffect(() => () => tickGeometry.dispose(), [tickGeometry]);

  const haloRef = useRef<THREE.Group>(null);
  const ringOuterRef = useRef<THREE.MeshBasicMaterial>(null);
  const ringMidRef = useRef<THREE.MeshBasicMaterial>(null);
  const ringInnerRef = useRef<THREE.MeshBasicMaterial>(null);
  const tickRef = useRef<THREE.LineBasicMaterial>(null);
  const pedestalRef = useRef<THREE.MeshBasicMaterial>(null);
  const tasselLeftRef = useRef<THREE.Group>(null);
  const tasselRightRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const params = controller.params;
    const halo = params.halo;
    const time = performance.now() / 1000;

    if (haloRef.current) {
      haloRef.current.rotation.z = time * 0.024 + params.flash * 0.4;
      const scale = 0.92 + 0.08 * halo + params.flash * 0.035;
      haloRef.current.scale.setScalar(scale);
    }
    if (ringOuterRef.current) ringOuterRef.current.opacity = 0.38 * halo + params.flash * 0.35;
    if (ringMidRef.current) ringMidRef.current.opacity = 0.34 * halo + params.flash * 0.25;
    if (ringInnerRef.current) ringInnerRef.current.opacity = 0.2 * halo;
    if (tickRef.current) tickRef.current.opacity = (0.34 + params.gild * 0.25) * halo;
    if (pedestalRef.current) pedestalRef.current.opacity = 0.28 * halo;

    const sway = Math.sin(time * 0.8) * 0.045;
    if (tasselLeftRef.current) {
      tasselLeftRef.current.rotation.z = 0.05 + sway;
      tasselLeftRef.current.rotation.x = Math.sin(time * 0.55) * 0.04;
    }
    if (tasselRightRef.current) {
      tasselRightRef.current.rotation.z = -0.05 + sway * 0.8;
      tasselRightRef.current.rotation.x = Math.sin(time * 0.62 + 1.2) * 0.04;
    }
  });

  const [r0, r1, r2] = SCENE_CONFIG.halo.radii;

  return (
    <>
      {/* 月轮光环 */}
      <group ref={haloRef} position={[0, 0.02, -0.95]}>
        <mesh>
          <torusGeometry args={[r2, 0.0045, 6, 160]} />
          <meshBasicMaterial
            ref={ringOuterRef}
            color={meta.colors.metal}
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
        <mesh>
          <torusGeometry args={[r1, 0.006, 6, 160]} />
          <meshBasicMaterial
            ref={ringMidRef}
            color={meta.colors.ui}
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
        <mesh>
          <torusGeometry args={[r0, 0.0035, 6, 160]} />
          <meshBasicMaterial
            ref={ringInnerRef}
            color={meta.colors.metal}
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
        <lineSegments geometry={tickGeometry}>
          <lineBasicMaterial
            ref={tickRef}
            color={meta.colors.metal}
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </lineSegments>
      </group>

      {/* 底部舞台细环 */}
      <mesh position={[0, -1.55, -0.35]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.62, 0.006, 6, 120]} />
        <meshBasicMaterial
          ref={pedestalRef}
          color={meta.colors.metal}
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* 两侧珠串飘带：以顶部为轴轻轻摆动 */}
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          ref={side === -1 ? tasselLeftRef : tasselRightRef}
          position={[side * 1.62, 1.02, -0.38]}
        >
          <mesh>
            <sphereGeometry args={[0.065, 12, 12]} />
            <meshStandardMaterial
              color={meta.colors.metal}
              metalness={0.82}
              roughness={0.28}
              emissive={meta.colors.metal}
              emissiveIntensity={0.3}
            />
          </mesh>
          {[0.14, 0.3, 0.48, 0.68].map((drop) => (
            <mesh key={drop} position={[0, -drop, 0]}>
              <sphereGeometry args={[0.035, 10, 10]} />
              <meshStandardMaterial
                color={meta.colors.metal}
                metalness={0.82}
                roughness={0.28}
                emissive={meta.colors.metal}
                emissiveIntensity={0.26}
              />
            </mesh>
          ))}
          {/* 立体丝绦：圆柱形垂饰从任何角度都有体积，不会侧视消失 */}
          <mesh position={[0, -1.13, 0]}>
            <cylinderGeometry args={[0.032, 0.05, 1.5, 10]} />
            <meshStandardMaterial
              color={meta.colors.ui}
              roughness={0.78}
              metalness={0.08}
              emissive={meta.colors.ui}
              emissiveIntensity={0.12}
              envMapIntensity={0.5}
            />
          </mesh>
          <mesh position={[0, -1.88, 0]}>
            <coneGeometry args={[0.055, 0.16, 8]} />
            <meshStandardMaterial
              color={meta.colors.metal}
              metalness={0.82}
              roughness={0.3}
              emissive={meta.colors.metal}
              emissiveIntensity={0.28}
            />
          </mesh>
        </group>
      ))}
    </>
  );
}
