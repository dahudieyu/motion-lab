"use client";

/**
 * 文件作用：「千面」戏曲面具交互页面客户端主入口。
 *
 * 职责：WebGL / 移动端 / 减少运动检测、动态加载三维戏台、组合 UI、
 * 注册键盘快捷键（1–4 / 空格 / G / A / O / R / Esc）。
 */

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import type { CSSProperties } from "react";
import { MASK_META, MASK_ORDER } from "@/config/masks";
import { useMaskExperience } from "@/hooks/useMaskExperience";
import { MaskHeader } from "@/components/ui/MaskHeader";
import { PersonaRail } from "@/components/ui/PersonaRail";
import { InfoPanel } from "@/components/ui/InfoPanel";
import { MaskControls } from "@/components/ui/MaskControls";
import { AboutPanel } from "@/components/ui/AboutPanel";
import { SceneBoundary } from "./SceneBoundary";
import styles from "@/styles/experience.module.css";

type Capability = "checking" | "ready" | "unavailable";

const MOBILE_QUERY = "(max-width: 900px)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeMobile(callback: () => void) {
  const query = window.matchMedia(MOBILE_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
function getMobileSnapshot() {
  return window.matchMedia(MOBILE_QUERY).matches;
}

function subscribeReducedMotion(callback: () => void) {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
function getReducedMotionSnapshot() {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

let webglSupportCache: boolean | null = null;
function getWebglSnapshot(): boolean {
  if (webglSupportCache === null) {
    try {
      const canvas = document.createElement("canvas");
      webglSupportCache = Boolean(
        canvas.getContext("webgl2") || canvas.getContext("webgl") || canvas.getContext("experimental-webgl"),
      );
    } catch {
      webglSupportCache = false;
    }
  }
  return webglSupportCache;
}
function subscribeWebgl() {
  return () => {};
}

const MaskScene = dynamic(() => import("@/scene/MaskScene").then((mod) => mod.MaskScene), {
  ssr: false,
  loading: () => <StagePlaceholder label="候场 / LOADING STAGE" />,
});

function StagePlaceholder({ label }: { label: string }) {
  return (
    <div className={styles.placeholder}>
      <span className={styles.placeholderText}>{label}</span>
      <span className={styles.placeholderLine} aria-hidden="true" />
    </div>
  );
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const value = parseInt(
    clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean,
    16,
  );
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function MaskExperience() {
  const reducedMotionInput = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  );
  const {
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
  } = useMaskExperience(reducedMotionInput);

  const webglSupported = useSyncExternalStore<boolean | null>(
    subscribeWebgl,
    getWebglSnapshot,
    () => null,
  );
  const capability: Capability =
    webglSupported === null ? "checking" : webglSupported ? "ready" : "unavailable";
  const isMobile = useSyncExternalStore(subscribeMobile, getMobileSnapshot, () => false);

  const [sceneStatus, setSceneStatus] = useState<"waiting" | "ready" | "timeout" | "failed">(
    "waiting",
  );
  const markSceneReady = useCallback(() => setSceneStatus("ready"), []);
  const markSceneFailed = useCallback(() => setSceneStatus("failed"), []);

  useEffect(() => {
    if (capability !== "ready" || sceneStatus !== "waiting") return;
    const timer = window.setTimeout(() => setSceneStatus("timeout"), 12000);
    return () => window.clearTimeout(timer);
  }, [capability, sceneStatus]);

  // 键盘快捷键
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "Escape") {
        if (state.aboutOpen) {
          event.preventDefault();
          closeAbout();
        }
        return;
      }
      if (state.aboutOpen) return;
      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable) {
          return;
        }
      }
      const index = ["1", "2", "3", "4"].indexOf(event.key);
      if (index >= 0) {
        event.preventDefault();
        requestMask(MASK_ORDER[index]);
        return;
      }
      if (event.key === " " || event.code === "Space") {
        event.preventDefault();
        cycleMask();
        return;
      }
      const key = event.key.toLowerCase();
      if (key === "g") toggleGild();
      else if (key === "a") toggleAutoPlay();
      else if (key === "o") toggleAutoRotate();
      else if (key === "r") resetView();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    state.aboutOpen,
    requestMask,
    cycleMask,
    toggleGild,
    toggleAutoPlay,
    toggleAutoRotate,
    resetView,
    closeAbout,
  ]);

  const currentMeta = MASK_META[state.selectedId];
  const style = {
    "--accent": currentMeta.colors.ui,
    "--aura": currentMeta.colors.aura,
  } as CSSProperties;
  const glowStyle = {
    background: `radial-gradient(circle at 50% 46%, ${hexToRgba(currentMeta.colors.aura, 0.26)} 0%, ${hexToRgba(currentMeta.colors.aura, 0.08)} 30%, rgba(0,0,0,0) 62%)`,
  };

  return (
    <main className={styles.experience} style={style} data-phase={state.phase} data-mask={state.sceneMaskId}>
      <div className={styles.stageBackdrop} aria-hidden="true">
        <div className={styles.glow} style={glowStyle} />
        <div className={styles.vignette} />
        <div className={styles.grain} />
      </div>

      <div className={styles.sceneLayer} aria-label="戏曲面具三维戏台">
        {capability === "unavailable" && (
          <div className={styles.fallback} role="alert">
            <p className={styles.fallbackCode}>WEBGL UNAVAILABLE</p>
            <h2 className={styles.fallbackTitle}>当前浏览器无法开启三维戏台</h2>
            <p className={styles.fallbackText}>
              请在浏览器设置中开启硬件加速，或改用支持 WebGL 的现代浏览器后重新打开本页。
            </p>
          </div>
        )}
        {capability === "checking" && <StagePlaceholder label="CHECKING WEBGL / 正在搭建戏台" />}
        {capability === "ready" && (
          <SceneBoundary onError={markSceneFailed}>
            <MaskScene
              controller={controller}
              sceneMaskId={state.sceneMaskId}
              autoRotate={state.autoRotate}
              reducedMotion={state.reducedMotion}
              isMobile={isMobile}
              viewResetToken={viewResetToken}
              onSceneReady={markSceneReady}
            />
          </SceneBoundary>
        )}
        {capability === "ready" && sceneStatus === "timeout" && (
          <div className={styles.fallback} role="alert">
            <p className={styles.fallbackCode}>SLOW STAGE</p>
            <h2 className={styles.fallbackTitle}>戏台搭建时间较长</h2>
            <p className={styles.fallbackText}>
              请按 F12 查看控制台错误，确认 WebGL 与硬件加速已开启，然后重试。
            </p>
            <button
              type="button"
              className={styles.fallbackButton}
              onClick={() => window.location.reload()}
            >
              重新载入
            </button>
          </div>
        )}
      </div>

      <div className={styles.frame}>
        <MaskHeader
          phase={state.phase}
          aboutOpen={state.aboutOpen}
          onSkipIntro={skipIntro}
          onToggleAbout={toggleAbout}
        />
        <PersonaRail selectedId={state.selectedId} phase={state.phase} onSelect={requestMask} />
        <InfoPanel selectedId={state.selectedId} phase={state.phase} />
        <footer className={styles.footer}>
          <MaskControls
            state={state}
            onCycle={cycleMask}
            onToggleGild={toggleGild}
            onToggleAutoPlay={toggleAutoPlay}
            onToggleAutoRotate={toggleAutoRotate}
            onResetView={resetView}
          />
          <p className={styles.hint}>拖动旋转 · 滚轮缩放 · 1–4 选相 · 空格 变脸</p>
        </footer>
      </div>

      <AboutPanel open={state.aboutOpen} onClose={closeAbout} />
    </main>
  );
}

