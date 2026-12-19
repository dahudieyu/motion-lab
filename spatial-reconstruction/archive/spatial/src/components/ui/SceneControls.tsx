"use client";

/**
 * 文件作用：底部次级控制栏：随模式变化的形态控制 + 通用相机 / 复位控制。
 *
 * 职责：
 * - 结构观测：实体 / 线框交叉切换（仅稳定观测状态可用）。
 * - 粒子解析：点云扩散度滑杆，直接改变真实粒子位置。
 * - 空间扫描：流光速度滑杆、重扫、暂停 / 继续。
 * - 几何解构：枝叶散开度滑杆，直接改变部件分离位置。
 * - 通用：自动旋转开关、重置视角（平滑）、复位（取消操作回到完整实体观测）。
 */

import type { CSSProperties } from "react";
import { ANIMATION_CONFIG } from "@/config/animation";
import type { ExperienceUiState } from "@/types/spatial";
import styles from "@/styles/experience.module.css";

type RangeControlProps = {
  label: string;
  code: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  disabled: boolean;
  onChange: (value: number) => void;
};

function RangeControl({
  label,
  code,
  value,
  min,
  max,
  step,
  display,
  disabled,
  onChange,
}: RangeControlProps) {
  const percent = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <label
      className={`${styles.rangeControl} ${disabled ? styles.rangeControlDisabled : ""}`}
      title={disabled ? "过渡完成后可调" : undefined}
    >
      <span className={styles.rangeHeader}>
        <span className={styles.controlLabel}>
          {label} <span className={styles.controlCode}>{code}</span>
        </span>
        <span className={styles.rangeValue}>{display}</span>
      </span>
      <input
        className={styles.rangeInput}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-label={label}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ "--range-progress": `${percent}%` } as CSSProperties}
      />
    </label>
  );
}

export type SceneControlsProps = {
  state: ExperienceUiState;
  onSpread: (value: number) => void;
  onExplodeAmount: (value: number) => void;
  onWireframe: (enabled: boolean) => void;
  onScanSpeed: (value: number) => void;
  onToggleScanPause: () => void;
  onRescan: () => void;
  onToggleAutoRotate: () => void;
  onResetView: () => void;
  onResetAll: () => void;
};

export function SceneControls({
  state,
  onSpread,
  onExplodeAmount,
  onWireframe,
  onScanSpeed,
  onToggleScanPause,
  onRescan,
  onToggleAutoRotate,
  onResetView,
  onResetAll,
}: SceneControlsProps) {
  const mode = state.targetMode;
  const modeReady = state.status === "ready" && state.activeMode === mode;
  const scanInteractive = mode === "scan" && state.status !== "loading" && state.status !== "intro";
  const canPauseScan = scanInteractive && state.status !== "ready" && state.scanProgress < 0.999;
  const showTransitionNote = !modeReady && mode !== "scan";

  return (
    <div className={styles.controlsBar}>
      <div className={styles.modeControls} key={mode}>
        {mode === "observe" && (
          <div className={styles.segmentedControl}>
            <span className={styles.controlLabel}>
              显示形式 <span className={styles.controlCode}>FORM</span>
            </span>
            <div className={styles.segmentedButtons} role="group" aria-label="结构观测显示形式">
              <button
                type="button"
                className={`${styles.segmentButton} ${!state.wireframe ? styles.segmentButtonActive : ""}`}
                aria-pressed={!state.wireframe}
                disabled={!modeReady}
                onClick={() => onWireframe(false)}
              >
                实体 <span className={styles.segmentCode}>SOLID</span>
              </button>
              <button
                type="button"
                className={`${styles.segmentButton} ${state.wireframe ? styles.segmentButtonActive : ""}`}
                aria-pressed={state.wireframe}
                disabled={!modeReady}
                onClick={() => onWireframe(true)}
              >
                线框 <span className={styles.segmentCode}>WIREFRAME</span>
              </button>
            </div>
          </div>
        )}

        {mode === "particles" && (
          <RangeControl
            label="点云扩散度"
            code="SPREAD"
            value={state.spread}
            min={0}
            max={1}
            step={0.01}
            display={`${Math.round(state.spread * 100)}%`}
            disabled={!modeReady}
            onChange={onSpread}
          />
        )}

        {mode === "scan" && (
          <>
            <RangeControl
              label="扫描速度"
              code="SCAN SPEED"
              value={state.scanSpeed}
              min={ANIMATION_CONFIG.scanSpeedMin}
              max={ANIMATION_CONFIG.scanSpeedMax}
              step={ANIMATION_CONFIG.scanSpeedStep}
              display={`×${state.scanSpeed.toFixed(1)}`}
              disabled={!scanInteractive}
              onChange={onScanSpeed}
            />
            <div className={styles.scanActions}>
              <button
                type="button"
                className={styles.controlButton}
                onClick={onRescan}
                disabled={!scanInteractive}
                title={!scanInteractive ? "进入扫描模式后可用" : undefined}
              >
                重播 <span className={styles.controlButtonCode}>RESCAN</span>
              </button>
              <button
                type="button"
                className={`${styles.controlButton} ${state.isScanPaused ? styles.controlButtonOn : ""}`}
                onClick={onToggleScanPause}
                disabled={!canPauseScan}
                aria-pressed={state.isScanPaused}
                title={!canPauseScan ? "扫描完成后不可暂停，可点击重扫" : undefined}
              >
                {state.isScanPaused ? "继续扫描" : "暂停"}{" "}
                <span className={styles.controlButtonCode}>
                  {state.isScanPaused ? "RESUME" : "PAUSE"}
                </span>
              </button>
            </div>
          </>
        )}

        {mode === "explode" && (
          <RangeControl
            label="部件展开度"
            code="EXPLODE"
            value={state.explodeAmount}
            min={0}
            max={1}
            step={0.01}
            display={`${Math.round(state.explodeAmount * 100)}%`}
            disabled={!modeReady}
            onChange={onExplodeAmount}
          />
        )}

        {showTransitionNote && (
          <span className={styles.controlsNote}>过渡完成后可调</span>
        )}
      </div>
      <div className={styles.commonControls}>
        <button
          type="button"
          className={`${styles.controlButton} ${state.autoRotate ? styles.controlButtonOn : ""}`}
          onClick={onToggleAutoRotate}
          aria-pressed={state.autoRotate}
        >
          自动旋转{" "}
          <span className={styles.controlButtonCode}>{state.autoRotate ? "ON" : "OFF"}</span>
        </button>
        <button type="button" className={styles.controlButton} onClick={onResetView}>
          重置视角 <span className={styles.controlButtonCode}>RESET VIEW</span>
        </button>
        <button
          type="button"
          className={`${styles.controlButton} ${styles.controlButtonPrimary}`}
          onClick={onResetAll}
        >
          复位 <span className={styles.controlButtonCode}>RESET</span>
        </button>
      </div>
    </div>
  );
}
