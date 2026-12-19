"use client";

/**
 * 文件作用：V2 交互状态 Hook，连接 UI 操作与统一过渡控制器。
 *
 * 职责：
 * - 创建并持有唯一的 TransitionController 实例。
 * - 维护 React UI 状态：模式、状态、扫描进度、用户参数、面板开关。
 * - 提供全部操作入口：模式请求、跳过开场、滑杆、扫描暂停 / 重扫、自动旋转、重置视角、复位。
 *
 * 不负责三维渲染与 GSAP 时间轴细节（由 TransitionController 管理）。
 */

import { useCallback, useEffect, useState } from "react";
import { ANIMATION_CONFIG } from "@/config/animation";
import { TransitionController } from "@/scene/transitions/transitionController";
import type { ExperienceUiState, SceneMode } from "@/types/spatial";
import { clamp01 } from "@/utils/math";

const INITIAL_UI_STATE: ExperienceUiState = {
  activeMode: "observe",
  targetMode: "observe",
  status: "loading",
  transitionId: 0,
  scanProgress: 0,
  isScanPaused: false,
  autoRotate: true,
  spread: ANIMATION_CONFIG.defaultParticleSpread,
  explodeAmount: ANIMATION_CONFIG.defaultExplosion,
  wireframe: false,
  scanSpeed: ANIMATION_CONFIG.defaultScanSpeed,
  metricsOpen: false,
  helpOpen: false,
  reducedMotion: false,
};

export type ExperienceController = {
  state: ExperienceUiState;
  /** 传给三维场景的控制器：组件每帧读取 controller.params。 */
  controller: TransitionController;
  requestMode: (mode: SceneMode) => void;
  skipIntro: () => void;
  setSpread: (value: number) => void;
  setExplodeAmount: (value: number) => void;
  setWireframe: (enabled: boolean) => void;
  setScanSpeed: (value: number) => void;
  toggleScanPause: () => void;
  rescanScan: () => void;
  toggleAutoRotate: () => void;
  resetView: () => void;
  resetAll: () => void;
  toggleMetrics: () => void;
  toggleHelp: () => void;
  closeHelp: () => void;
  /** 每次“重置视角 / 复位”递增，CameraRig 监听它执行平滑相机复位。 */
  viewResetToken: number;
};

export function useExperience(reducedMotionInput: boolean): ExperienceController {
  const [state, setState] = useState<ExperienceUiState>(INITIAL_UI_STATE);
  const [viewResetToken, setViewResetToken] = useState(0);
  // 懒初始化唯一控制器；setState 引用稳定，回调更新对应 UI 状态
  const [controller] = useState(
    () =>
      new TransitionController({
        onSnapshot: (patch) => setState((prev) => ({ ...prev, ...patch })),
      }),
  );

  // 系统开启“减少动态效果”：跳过开场、停止默认自转，后续过渡使用极短时长
  useEffect(() => {
    if (!reducedMotionInput) return;
    const timer = window.setTimeout(() => {
      controller.setReducedMotion(true);
      setState((prev) =>
        prev.reducedMotion ? prev : { ...prev, reducedMotion: true, autoRotate: false },
      );
    }, 0);
    return () => window.clearTimeout(timer);
  }, [reducedMotionInput, controller]);

  // 卸载时终止活动 GSAP 时间轴
  useEffect(() => {
    return () => controller.dispose();
  }, [controller]);

  const requestMode = useCallback((mode: SceneMode) => controller.requestMode(mode), [controller]);
  const skipIntro = useCallback(() => controller.skipIntro(), [controller]);
  const toggleScanPause = useCallback(() => controller.toggleScanPause(), [controller]);
  const rescanScan = useCallback(() => controller.rescanScan(), [controller]);

  const setSpread = useCallback(
    (value: number) => {
      const clamped = clamp01(value);
      controller.setParticleSpread(clamped);
      setState((prev) => ({ ...prev, spread: clamped }));
    },
    [controller],
  );

  const setExplodeAmount = useCallback(
    (value: number) => {
      const clamped = clamp01(value);
      controller.setExplodeAmount(clamped);
      setState((prev) => ({ ...prev, explodeAmount: clamped }));
    },
    [controller],
  );

  const setWireframe = useCallback(
    (enabled: boolean) => {
      controller.setWireframe(enabled);
      setState((prev) => ({ ...prev, wireframe: enabled }));
    },
    [controller],
  );

  const setScanSpeed = useCallback(
    (value: number) => {
      controller.setScanSpeed(value);
      setState((prev) => ({ ...prev, scanSpeed: value }));
    },
    [controller],
  );

  const toggleAutoRotate = useCallback(() => {
    setState((prev) => ({ ...prev, autoRotate: !prev.autoRotate }));
  }, []);

  const resetView = useCallback(() => {
    setViewResetToken((token) => token + 1);
  }, []);

  const resetAll = useCallback(() => {
    controller.resetAll();
    setViewResetToken((token) => token + 1);
    setState((prev) => ({
      ...prev,
      spread: ANIMATION_CONFIG.defaultParticleSpread,
      explodeAmount: ANIMATION_CONFIG.defaultExplosion,
      wireframe: false,
      scanSpeed: ANIMATION_CONFIG.defaultScanSpeed,
      autoRotate: prev.reducedMotion ? false : true,
      metricsOpen: prev.metricsOpen,
      helpOpen: false,
    }));
  }, [controller]);

  const toggleMetrics = useCallback(() => {
    setState((prev) => ({ ...prev, metricsOpen: !prev.metricsOpen }));
  }, []);

  const toggleHelp = useCallback(() => {
    setState((prev) => ({ ...prev, helpOpen: !prev.helpOpen }));
  }, []);

  const closeHelp = useCallback(() => {
    setState((prev) => (prev.helpOpen ? { ...prev, helpOpen: false } : prev));
  }, []);

  return {
    state,
    controller,
    requestMode,
    skipIntro,
    setSpread,
    setExplodeAmount,
    setWireframe,
    setScanSpeed,
    toggleScanPause,
    rescanScan,
    toggleAutoRotate,
    resetView,
    resetAll,
    toggleMetrics,
    toggleHelp,
    closeHelp,
    viewResetToken,
  };
}
