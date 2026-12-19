"use client";

/**
 * 文件作用：相机与观察控制：OrbitControls、解构时的自动后移让位、以及平滑重置视角。
 *
 * 职责：
 * - 挂载 OrbitControls，支持鼠标拖动、滚轮和触屏双指缩放。
 * - 读取 controller.params.cameraDistanceMix，仅在其变化时平滑调整相机距离；
 *   用户正在拖动 / 缩放时自动让位，不与 OrbitControls 争夺相机。
 * - 监听 viewResetToken：0.8 秒内用 GSAP 平滑回到默认位置与观察目标，不改变当前形态。
 */

import { useEffect, useMemo, useRef } from "react";
import type { ComponentRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import gsap from "gsap";
import * as THREE from "three";
import { ANIMATION_CONFIG } from "@/config/animation";
import { SCENE_CONFIG, getInitialCameraPosition } from "@/config/scene";
import type { TransitionController } from "./transitions/transitionController";

export type CameraRigProps = {
  controller: TransitionController;
  isMobile: boolean;
  reducedMotion: boolean;
  viewResetToken: number;
};

export function CameraRig({
  controller,
  isMobile,
  reducedMotion,
  viewResetToken,
}: CameraRigProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((state) => state.camera);
  const target = useMemo(() => new THREE.Vector3(...SCENE_CONFIG.camera.target), []);
  const initialPosition = useMemo(() => getInitialCameraPosition(isMobile), [isMobile]);

  const get = useThree(state => state.get);
  const aspect = useThree(({ size }) => size.width / Math.max(1, size.height));
  useEffect(() => {
    const { camera } = get();
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    camera.zoom = Math.min(1, aspect * (isMobile ? 1.05 : 0.84));
    camera.updateProjectionMatrix();
  }, [aspect, get, isMobile]);

  const interactingRef = useRef(false);
  const lastMixRef = useRef(0);
  const resetTweenRef = useRef<gsap.core.Tween | null>(null);
  const lastResetToken = useRef(viewResetToken);

  // 监听 OrbitControls 交互状态：用户开始拖动 / 缩放时让自动相机运动让位
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const handleStart = () => {
      interactingRef.current = true;
    };
    const handleEnd = () => {
      interactingRef.current = false;
    };
    controls.addEventListener("start", handleStart);
    controls.addEventListener("end", handleEnd);
    return () => {
      controls.removeEventListener("start", handleStart);
      controls.removeEventListener("end", handleEnd);
    };
  }, []);

  // 解构时相机适度后移：只在 cameraDistanceMix 变化时调整，保持用户手动缩放比例
  useFrame(() => {
    const controls = controlsRef.current;
    const mix = controller.params.cameraDistanceMix;
    if (!controls || interactingRef.current || resetTweenRef.current?.isActive()) {
      lastMixRef.current = mix;
      return;
    }
    const previous = lastMixRef.current;
    if (Math.abs(mix - previous) < 0.0005) return;

    const currentDistance = camera.position.distanceTo(controls.target);
    if (currentDistance < 1e-4) {
      lastMixRef.current = mix;
      return;
    }
    const pullback = SCENE_CONFIG.camera.explodePullback;
    const desiredDistance =
      (currentDistance * (1 + mix * pullback)) / Math.max(0.01, 1 + previous * pullback);
    const direction = camera.position.clone().sub(controls.target).normalize();
    camera.position.copy(controls.target).addScaledVector(direction, desiredDistance);
    controls.update();
    lastMixRef.current = mix;
  });

  // 平滑重置视角（0.8 秒，不修改几何形态）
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
        } else {
          camera.lookAt(endTarget);
        }
      },
      onComplete: () => {
        if (controls) controls.enabled = true;
        if (resetTweenRef.current === tween) resetTweenRef.current = null;
        lastMixRef.current = controller.params.cameraDistanceMix;
      },
    });
    resetTweenRef.current = tween;

    return () => {
      tween.kill();
      if (controls) controls.enabled = true;
    };
  }, [viewResetToken, camera, target, initialPosition, reducedMotion, controller]);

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
      minDistance={SCENE_CONFIG.camera.minDistance}
      maxDistance={SCENE_CONFIG.camera.maxDistance}
      minPolarAngle={controls.minPolarAngle}
      maxPolarAngle={controls.maxPolarAngle}
    />
  );
}
