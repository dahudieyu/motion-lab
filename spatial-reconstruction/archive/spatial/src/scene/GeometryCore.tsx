"use client";
import type { TreeStyle } from "./treeMorph";



import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ANIMATION_CONFIG } from "@/config/animation";
import { createCoreGeometry } from "./geometry/createCoreGeometry";
import { ScanPlane } from "./objects/ScanPlane";
import { SolidMesh } from "./objects/SolidMesh";
import type { TransitionController } from "./transitions/transitionController";

export type GeometryCoreProps = {
  style: TreeStyle;
  controller: TransitionController;
  /** 当前设备实际点云采样预算。 */
  pointCount: number;
  autoRotate: boolean;
  reducedMotion: boolean;
};

export function GeometryCore({ style, controller, pointCount, autoRotate, reducedMotion }: GeometryCoreProps) {
  const geometryData = useMemo(() => createCoreGeometry(pointCount), [pointCount]);
  useEffect(() => () => geometryData.dispose(), [geometryData]);

  const turnRef = useRef<THREE.Group>(null);
  const rotationRef = useRef(0);
  useFrame((_, rawDelta) => {
    const group = turnRef.current;
    if (!group) return;
    const dt = Math.min(rawDelta, .08);
    if (autoRotate) rotationRef.current += dt * ANIMATION_CONFIG.rotationSpeed;
    const { introOffset, explodeAmount, scanPlaneOpacity } = controller.params;
    const angle = rotationRef.current;
    group.rotation.y = angle + introOffset*.36;
    group.scale.setScalar(1 - .12*introOffset - .07*scanPlaneOpacity - .10*explodeAmount);
  });

  return (
    <group ref={turnRef}>
      <SolidMesh style={style} reducedMotion={reducedMotion} geometryData={geometryData} controller={controller} />
      <ScanPlane geometryData={geometryData} controller={controller} />

    </group>
  );
}
