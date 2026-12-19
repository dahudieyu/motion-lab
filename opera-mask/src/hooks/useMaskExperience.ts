"use client";

/**
 * 文件作用：「千面」交互状态 Hook，连接 UI 操作与唯一的 MaskTransitionController。
 */

import { useCallback, useEffect, useState } from "react";
import { ANIMATION_CONFIG } from "@/config/animation";
import { getNextMaskId } from "@/config/masks";
import { MaskTransitionController } from "@/scene/transitions/maskController";
import type { MaskId, MaskUiState } from "@/types/mask";

const INITIAL_UI_STATE: MaskUiState = {
  selectedId: "hong",
  sceneMaskId: "hong",
  phase: "loading",
  gilded: false,
  autoPlay: false,
  autoRotate: false,
  reducedMotion: false,
  aboutOpen: false,
};

export type MaskExperienceController = {
  state: MaskUiState;
  controller: MaskTransitionController;
  requestMask: (id: MaskId) => void;
  cycleMask: () => void;
  skipIntro: () => void;
  toggleGild: () => void;
  toggleAutoPlay: () => void;
  toggleAutoRotate: () => void;
  resetView: () => void;
  toggleAbout: () => void;
  closeAbout: () => void;
  viewResetToken: number;
};

export function useMaskExperience(reducedMotionInput: boolean): MaskExperienceController {
  const [state, setState] = useState<MaskUiState>(INITIAL_UI_STATE);
  const [viewResetToken, setViewResetToken] = useState(0);
  const [controller] = useState(
    () =>
      new MaskTransitionController({
        onPhase: (phase) => setState((prev) => ({ ...prev, phase })),
        onApplyMask: (id) => setState((prev) => ({ ...prev, sceneMaskId: id })),
      }),
  );

  // 系统减少动态偏好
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

  // 卸载时清理时间轴
  useEffect(() => () => controller.dispose(), [controller]);

  const requestMask = useCallback(
    (id: MaskId) => {
      controller.selectMask(id);
      setState((prev) => ({ ...prev, selectedId: id, autoPlay: false }));
    },
    [controller],
  );

  const cycleMask = useCallback(() => {
    const next = getNextMaskId(state.selectedId);
    controller.selectMask(next);
    setState((prev) => ({ ...prev, selectedId: next, autoPlay: false }));
  }, [controller, state.selectedId]);

  // 巡演模式：稳定停留一段时间后自动变脸到下一面
  useEffect(() => {
    if (!state.autoPlay || state.phase !== "idle") return;
    const timer = window.setTimeout(() => {
      const next = getNextMaskId(state.selectedId);
      controller.selectMask(next);
      setState((prev) => ({ ...prev, selectedId: next }));
    }, ANIMATION_CONFIG.autoPlayHoldMs);
    return () => window.clearTimeout(timer);
  }, [state.autoPlay, state.phase, state.selectedId, controller]);

  const skipIntro = useCallback(() => controller.skipIntro(), [controller]);

  const toggleGild = useCallback(() => {
    const next = !state.gilded;
    controller.setGilded(next);
    setState((prev) => ({ ...prev, gilded: next }));
  }, [controller, state.gilded]);

  const toggleAutoPlay = useCallback(() => {
    setState((prev) => ({ ...prev, autoPlay: !prev.autoPlay }));
  }, []);

  const toggleAutoRotate = useCallback(() => {
    setState((prev) => ({ ...prev, autoRotate: !prev.autoRotate }));
  }, []);

  const resetView = useCallback(() => {
    setViewResetToken((token) => token + 1);
  }, []);

  const toggleAbout = useCallback(() => {
    setState((prev) => ({ ...prev, aboutOpen: !prev.aboutOpen }));
  }, []);

  const closeAbout = useCallback(() => {
    setState((prev) => (prev.aboutOpen ? { ...prev, aboutOpen: false } : prev));
  }, []);

  return {
    state,
    controller,
    requestMask,
    cycleMask,
    skipIntro,
    toggleGild,
    toggleAutoPlay,
    toggleAutoRotate,
    resetView,
    toggleAbout,
    closeAbout,
    viewResetToken,
  };
}
