"use client";

/**
 * 文件作用：渲染空间参考：底部细网格、坐标轴刻度与底部刻度圆环。
 *
 * 职责：
 * - 使用静态合并线几何控制 draw call，只在开场与模式切换时由 referenceOpacity 控制显现。
 * - 保持低对比度，提供空间尺度参考而不争夺主体注意力。
 */

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SCENE_CONFIG, THREE_COLORS } from "@/config/scene";
import type { TransitionController } from "@/scene/transitions/transitionController";

type ReferenceGeometries = {
  grid: THREE.BufferGeometry;
  axes: THREE.BufferGeometry;
  ring: THREE.BufferGeometry;
};

function createReferenceGeometries(): ReferenceGeometries {
  const { gridSize, gridDivisions, floorY, axisLength, tickStep, ringRadius, ringTicks } =
    SCENE_CONFIG.reference;

  // 底部细网格（XZ 平面）
  const gridPositions: number[] = [];
  for (let i = 0; i <= gridDivisions; i += 1) {
    const offset = -gridSize / 2 + (gridSize * i) / gridDivisions;
    gridPositions.push(-gridSize / 2, floorY, offset, gridSize / 2, floorY, offset);
    gridPositions.push(offset, floorY, -gridSize / 2, offset, floorY, gridSize / 2);
  }
  const grid = new THREE.BufferGeometry();
  grid.setAttribute("position", new THREE.Float32BufferAttribute(gridPositions, 3));

  // 三条坐标轴与刻度短线
  const axisPositions: number[] = [];
  const tick = 0.06;
  axisPositions.push(-axisLength, 0, 0, axisLength, 0, 0);
  axisPositions.push(0, -axisLength, 0, 0, axisLength, 0);
  axisPositions.push(0, 0, -axisLength, 0, 0, axisLength);
  for (let d = -axisLength; d <= axisLength + 1e-6; d += tickStep) {
    if (Math.abs(d) < 1e-6) continue;
    axisPositions.push(d, -tick, 0, d, tick, 0);
    axisPositions.push(-tick, d, 0, tick, d, 0);
    axisPositions.push(0, -tick, d, 0, tick, d);
  }
  const axes = new THREE.BufferGeometry();
  axes.setAttribute("position", new THREE.Float32BufferAttribute(axisPositions, 3));

  // 底部刻度圆环 + 径向短刻度
  const ringPositions: number[] = [];
  const segments = 96;
  for (let i = 0; i < segments; i += 1) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    ringPositions.push(
      Math.cos(a0) * ringRadius, floorY, Math.sin(a0) * ringRadius,
      Math.cos(a1) * ringRadius, floorY, Math.sin(a1) * ringRadius,
    );
  }
  for (let i = 0; i < ringTicks; i += 1) {
    const angle = (i / ringTicks) * Math.PI * 2;
    const long = i % 7 === 0;
    const inner = ringRadius - (long ? 0.2 : 0.09);
    ringPositions.push(
      Math.cos(angle) * inner, floorY, Math.sin(angle) * inner,
      Math.cos(angle) * ringRadius, floorY, Math.sin(angle) * ringRadius,
    );
  }
  const ring = new THREE.BufferGeometry();
  ring.setAttribute("position", new THREE.Float32BufferAttribute(ringPositions, 3));

  return { grid, axes, ring };
}

export type SpatialGridProps = {
  controller: TransitionController;
};

export function SpatialGrid({ controller }: SpatialGridProps) {
  const geometries = useMemo(() => createReferenceGeometries(), []);
  useEffect(() => {
    return () => {
      geometries.grid.dispose();
      geometries.axes.dispose();
      geometries.ring.dispose();
    };
  }, [geometries]);

  const gridRef = useRef<THREE.LineBasicMaterial>(null);
  const axesRef = useRef<THREE.LineBasicMaterial>(null);
  const ringRef = useRef<THREE.LineBasicMaterial>(null);

  useFrame(() => {
    const grid = gridRef.current;
    const axes = axesRef.current;
    const ring = ringRef.current;
    if (!grid || !axes || !ring) return;

    const reveal = controller.params.referenceOpacity;
    grid.opacity = 0.72 * reveal;
    axes.opacity = 0.32 * reveal;
    ring.opacity = 0.46 * reveal;
  });

  return (
    <group>
      <lineSegments geometry={geometries.grid} renderOrder={0}>
        <lineBasicMaterial
          ref={gridRef}
          color={THREE_COLORS.grid}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </lineSegments>
      <lineSegments geometry={geometries.axes} renderOrder={0}>
        <lineBasicMaterial
          ref={axesRef}
          color={THREE_COLORS.muted}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </lineSegments>
      <lineSegments geometry={geometries.ring} renderOrder={0}>
        <lineBasicMaterial
          ref={ringRef}
          color={THREE_COLORS.muted}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </lineSegments>
    </group>
  );
}
