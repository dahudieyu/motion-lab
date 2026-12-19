"use client";

/**
 * 文件作用：「千面」三维场景入口：透明 Canvas、灯光、面具主体、光环装饰、粒子与相机。
 */

import { memo, useEffect, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { MASK_META } from "@/config/masks";
import { SCENE_CONFIG, getInitialCameraPosition } from "@/config/scene";
import type { MaskId } from "@/types/mask";
import { CameraRig } from "./CameraRig";
import { MaskCore } from "./MaskCore";
import { Ornaments } from "./Ornaments";
import { Particles } from "./Particles";
import { SceneEnvironment } from "./SceneEnvironment";
import type { MaskTransitionController } from "./transitions/maskController";

export type MaskSceneProps = {
  controller: MaskTransitionController;
  sceneMaskId: MaskId;
  autoRotate: boolean;
  reducedMotion: boolean;
  isMobile: boolean;
  viewResetToken: number;
  onSceneReady?: () => void;
};

export const MaskScene = memo(function MaskScene({
  controller,
  sceneMaskId,
  autoRotate,
  reducedMotion,
  isMobile,
  viewResetToken,
  onSceneReady,
}: MaskSceneProps) {
  const initialCameraPosition = useMemo(() => getInitialCameraPosition(isMobile), [isMobile]);
  const meta = MASK_META[sceneMaskId];

  useEffect(() => {
    controller.startIntro();
    onSceneReady?.();
  }, [controller, onSceneReady]);

  return (
    <div className="mask-canvas" style={{ width: "100%", height: "100%" }}>
      <Canvas
        dpr={[...SCENE_CONFIG.renderer.dpr]}
        camera={{
          position: initialCameraPosition,
          fov: SCENE_CONFIG.camera.fov,
          near: SCENE_CONFIG.camera.near,
          far: SCENE_CONFIG.camera.far,
        }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <SceneEnvironment />

        {/* 暖白主光 + 角色色侧后轮廓光 + 低强度环境光 */}
        <ambientLight intensity={0.42} color="#F3E7D0" />
        <directionalLight position={[3.4, 3.4, 5.4]} intensity={2.5} color="#FFE7C4" />
        <directionalLight position={[-4.2, 1.4, -2.4]} intensity={2.0} color={meta.colors.aura} />
        <pointLight position={[0, 0.4, -2.1]} intensity={16} distance={9} decay={2} color={meta.colors.aura} />
        <directionalLight position={[0.4, -2.6, 3.6]} intensity={0.55} color="#C7A472" />

        <MaskCore
          controller={controller}
          sceneMaskId={sceneMaskId}
          autoRotate={autoRotate}
          reducedMotion={reducedMotion}
        />
        <Ornaments controller={controller} sceneMaskId={sceneMaskId} />
        <Particles
          controller={controller}
          sceneMaskId={sceneMaskId}
          isMobile={isMobile}
          reducedMotion={reducedMotion}
        />
        <CameraRig
          isMobile={isMobile}
          reducedMotion={reducedMotion}
          viewResetToken={viewResetToken}
        />
      </Canvas>
    </div>
  );
});
