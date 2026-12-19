"use client";

/**
 * 文件作用：相机与轨道控制：支持拖动旋转、滚轮 / 双指缩放与平滑重置视角。
 */

import { useEffect, useMemo, useRef } from "react";
import type { ComponentRef } from "react";
import { useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import gsap from "gsap";
import * as THREE from "three";
import { ANIMATION_CONFIG } from "@/config/animation";
import { SCENE_CONFIG, getInitialCameraPosition } from "@/config/scene";

export type CameraRigProps = {
  isMobile: boolean;
  reducedMotion: boolean;
  viewResetToken: number;
};

export function CameraRig({ isMobile, reducedMotion, viewResetToken }: CameraRigProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((state) => state.camera);
  const target = useMemo(() => new THREE.Vector3(...SCENE_CONFIG.camera.target), []);
  const initialPosition = useMemo(() => getInitialCameraPosition(isMobile), [isMobile]);
  const lastResetToken = useRef(viewResetToken);
  const resetTweenRef = useRef<gsap.core.Tween | null>(null);

  useEffect(() => {
    if (viewResetToken === lastResetToken.current) return;
    lastResetToken.current = viewResetToken;

    const controls = controlsRef.current;
    const duration = reducedMotion ? 0.02 : ANIMATION_CONFIG.cameraResetDuration;
    resetTweenRef.current?.kill();

    const startPosition = camera.position.clone();
    const startTarget = controls ? controls.target.clone() : target.clone();
    const endPosition = new THREE.Vector3(...initialPosition);
    const endTarget = target.clone();
    const proxy = { progress: 0 };
    if (controls) controls.enabled = false;

    const tween = gsap.to(proxy, {
      progress: 1,
      duration,
      ease: "power2.inOut",
      overwrite: true,
      onUpdate: () => {
        camera.position.lerpVectors(startPosition, endPosition, proxy.progress);
        if (controls) {
          controls.target.lerpVectors(startTarget, endTarget, proxy.progress);
          controls.update();
        }
      },
      onComplete: () => {
        if (controls) controls.enabled = true;
        if (resetTweenRef.current === tween) resetTweenRef.current = null;
      },
    });
    resetTweenRef.current = tween;

    return () => {
      tween.kill();
      if (controls) controls.enabled = true;
    };
  }, [viewResetToken, camera, target, initialPosition, reducedMotion]);

  const cameraConfig = SCENE_CONFIG.camera;
  const controls = SCENE_CONFIG.controls;

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={target}
      enablePan={false}
      enableDamping
      dampingFactor={controls.dampingFactor}
      rotateSpeed={controls.rotateSpeed}
      zoomSpeed={controls.zoomSpeed}
      minDistance={cameraConfig.minDistance}
      maxDistance={cameraConfig.maxDistance}
      minPolarAngle={cameraConfig.minPolar}
      maxPolarAngle={cameraConfig.maxPolar}
    />
  );
}
