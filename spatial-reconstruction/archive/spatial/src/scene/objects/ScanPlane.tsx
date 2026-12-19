"use client";

/**
 * 文件作用：渲染与模型局部坐标系一致的扫描平面、网格与强调色边框。
 *
 * 职责：
 * - 位于模型的旋转 / 倾斜坐标组内，垂直于局部 X 轴，随 scanProgress 移动。
 * - 半透明扫描面 + 稀疏真实网格线 + 暗铜红活动边框；“扫描框架展开”通过 opacity 驱动轻微缩放。
 * - 扫描前沿高亮由点云 / 线框着色器配合实现。
 */

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SCENE_CONFIG, THREE_COLORS } from "@/config/scene";
import type { CoreGeometryData } from "@/scene/geometry/createCoreGeometry";
import type { TransitionController } from "@/scene/transitions/transitionController";
import { clamp01, lerp } from "@/utils/math";

function createPlaneGridGeometry(widthZ: number, heightY: number, divisions: number) {
  const positions: number[] = [];
  for (let i = 0; i <= divisions; i += 1) {
    const z = -widthZ / 2 + (widthZ * i) / divisions;
    positions.push(0, -heightY / 2, z, 0, heightY / 2, z);
  }
  for (let i = 0; i <= divisions; i += 1) {
    const y = -heightY / 2 + (heightY * i) / divisions;
    positions.push(0, y, -widthZ / 2, 0, y, widthZ / 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

function createPlaneBorderGeometry(widthZ: number, heightY: number) {
  const w = widthZ / 2;
  const h = heightY / 2;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [
        0, -h, -w, 0, -h, w,
        0, -h, w, 0, h, w,
        0, h, w, 0, h, -w,
        0, h, -w, 0, -h, -w,
      ],
      3,
    ),
  );
  return geometry;
}

export type ScanPlaneProps = {
  geometryData: CoreGeometryData;
  controller: TransitionController;
};

export function ScanPlane({ geometryData, controller }: ScanPlaneProps) {
  const { bounds } = geometryData;
  const { padding, gridDivisions, fillOpacity, gridOpacity, borderOpacity } = SCENE_CONFIG.scan;

  const heightY = bounds.maxY - bounds.minY + padding * 2;
  const widthZ = bounds.maxZ - bounds.minZ + padding * 2;
  const centerY = (bounds.maxY + bounds.minY) / 2;
  const centerZ = (bounds.maxZ + bounds.minZ) / 2;
  const startX = bounds.minX;
  const endX = bounds.maxX;

  const gridGeometry = useMemo(
    () => createPlaneGridGeometry(widthZ, heightY, gridDivisions),
    [widthZ, heightY, gridDivisions],
  );
  const borderGeometry = useMemo(
    () => createPlaneBorderGeometry(widthZ, heightY),
    [widthZ, heightY],
  );
  useEffect(() => {
    return () => {
      gridGeometry.dispose();
      borderGeometry.dispose();
    };
  }, [gridGeometry, borderGeometry]);

  const groupRef = useRef<THREE.Group>(null);
  const fillRef = useRef<THREE.MeshBasicMaterial>(null);
  const gridRef = useRef<THREE.LineBasicMaterial>(null);
  const borderRef = useRef<THREE.LineBasicMaterial>(null);

  useFrame(() => {
    const group = groupRef.current;
    const fill = fillRef.current;
    const grid = gridRef.current;
    const border = borderRef.current;
    if (!group || !fill || !grid || !border) return;

    const params = controller.params;
    const opacity = params.scanPlaneOpacity;
    const visible = opacity > 0.004;
    group.visible = visible;
    if (!visible) return;

    group.position.x = lerp(startX, endX, params.scanProgress);
    // 扫描框架展开：显现初期略微收窄，随后展开到完整尺寸
    const appear = clamp01(opacity);
    const scaleYZ = 0.88 + 0.12 * appear;
    group.scale.set(1, scaleYZ, scaleYZ);

    fill.opacity = fillOpacity * opacity;
    grid.opacity = gridOpacity * opacity;
    border.opacity = borderOpacity * opacity;
  });

  return (
    <group ref={groupRef} position={[startX, centerY, centerZ]} renderOrder={0}>
      {/* 垂直局部 X 轴的半透明扫描面 */}
      <mesh rotation={[0, Math.PI / 2, 0]} renderOrder={0}>
        <planeGeometry args={[widthZ, heightY]} />
        <meshBasicMaterial
          ref={fillRef}
          color={THREE_COLORS.scan}
          transparent
          opacity={0}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* 稀疏真实网格线 */}
      <lineSegments geometry={gridGeometry} renderOrder={0}>
        <lineBasicMaterial
          ref={gridRef}
          color={THREE_COLORS.scan}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </lineSegments>
      {/* 暗铜红活动边框 */}
      <lineSegments geometry={borderGeometry} renderOrder={0}>
        <lineBasicMaterial
          ref={borderRef}
          color={THREE_COLORS.accent}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </lineSegments>
    </group>
  );
}
