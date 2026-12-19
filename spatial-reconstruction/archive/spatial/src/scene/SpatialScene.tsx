"use client";
import type { TreeStyle } from "./treeMorph";

/**
 * 文件作用：V2 R3F Canvas 与三维场景组装入口。
 *
 * 职责：
 * - 在客户端初始化 Canvas、灯光、背景、空间参考与核心模型。
 * - 场景挂载后通知控制器开始短开场，卸载时通知控制器清理开场状态。
 * - 通过 CameraRig 处理相机；通过 GeometryCore 组合所有对象。
 *
 * 不负责二维界面与用户操作按钮。
 */

import { memo, useEffect, useMemo } from "react";
import { Pollen } from "./objects/Pollen";
import { Canvas } from "@react-three/fiber";
import { SCENE_CONFIG, getInitialCameraPosition } from "@/config/scene";
import { CameraRig } from "./CameraRig";
import { GeometryCore } from "./GeometryCore";
import type { TransitionController } from "./transitions/transitionController";

export type SpatialSceneProps = {
  style: TreeStyle;
  controller: TransitionController;
  isMobile: boolean;
  autoRotate: boolean;
  reducedMotion: boolean;
  viewResetToken: number;
  /** Canvas 挂载完成通知，用于结束加载占位与超时计时。 */
  onSceneReady?: () => void;
};

export const SpatialScene = memo(function SpatialScene({
  style,
  controller,
  isMobile,
  autoRotate,
  reducedMotion,
  viewResetToken,
  onSceneReady,
}: SpatialSceneProps) {
  const pointCount = isMobile
    ? SCENE_CONFIG.pointCloud.mobileCount
    : SCENE_CONFIG.pointCloud.desktopCount;
  const initialCameraPosition = useMemo(() => getInitialCameraPosition(isMobile), [isMobile]);

  useEffect(() => {
    controller.attachScene();
    onSceneReady?.();
    return () => {
      controller.detachScene();
    };
  }, [controller, onSceneReady]);

  return (
    <div className="spatial-canvas" style={{ width: "100%", height: "100%" }}>
      <Canvas
        flat
        dpr={[...SCENE_CONFIG.renderer.dpr]}
        camera={{
          position: initialCameraPosition,
          fov: SCENE_CONFIG.camera.fov,
          near: SCENE_CONFIG.camera.near,
          far: SCENE_CONFIG.camera.far,
        }}
        gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <Pollen reducedMotion={reducedMotion} />
        <GeometryCore style={style} controller={controller} pointCount={pointCount} autoRotate={autoRotate} reducedMotion={reducedMotion} />
        <CameraRig
          controller={controller}
          isMobile={isMobile}
          reducedMotion={reducedMotion}
          viewResetToken={viewResetToken}
        />
      </Canvas>
    </div>
  );
});
