/**
 * 文件作用：右侧实时几何参数面板，数据来自真实场景与用户参数。
 *
 * 职责：
 * - 根据当前目标模式展示当前形态、结构部件数、实际点数与模式相关参数
 *   （扫描进度 / 扩散度 / 展开度 / 显示形式），不生成假数据。
 * - 参数可折叠；折叠后仍保留展开按钮，主模式与复位控制位于其他区域不受影响。
 * - 内容切换使用时长为 200ms 左右的 CSS 裁切淡入动画。
 */

import { useMemo } from "react";
import type { CSSProperties } from "react";
import { SCENE_CONFIG, MODE_META } from "@/config/scene";
import type { ExperienceUiState } from "@/types/spatial";
import styles from "@/styles/experience.module.css";

export type MetricsPanelProps = {
  state: ExperienceUiState;
  /** 当前设备实际使用的点云采样数量。 */
  pointCount: number;
  onToggle: () => void;
};

const numberFormatter = new Intl.NumberFormat("en-US");

export function MetricsPanel({ state, pointCount, onToggle }: MetricsPanelProps) {
  const mode = state.targetMode;
  const meta = MODE_META[mode];

  const formLabel = useMemo(() => {
    switch (mode) {
      case "observe":
        return state.wireframe ? "结构观测 · 线框" : "结构观测 · 实体";
      case "particles":
        return "粒子解析 · 点云";
      case "scan":
        return "空间扫描 · 重建";
      case "explode":
        return "几何解构 · 分离";
      default:
        return meta.label;
    }
  }, [mode, meta.label, state.wireframe]);

  const scanPercent = Math.round(state.scanProgress * 100);
  const scanStatusText =
    state.scanProgress >= 0.999 && state.status === "ready"
      ? "已完成"
      : state.isScanPaused
        ? "已暂停"
        : "扫描中";

  return (
    <aside
      className={`${styles.metricsPanel} ${state.metricsOpen ? "" : styles.metricsCollapsed}`}
      aria-label="实时几何参数"
    >
      <div className={styles.metricsHeader}>
        {state.metricsOpen && <p className={styles.panelLabel}>METRICS / 实时几何参数</p>}
        <button
          type="button"
          className={styles.metricsToggle}
          onClick={onToggle}
          aria-expanded={state.metricsOpen}
          aria-label={state.metricsOpen ? "收起实时几何参数" : "展开实时几何参数"}
        >
          {state.metricsOpen ? "收起 −" : "参数 +"}
        </button>
      </div>

      {state.metricsOpen && (
        <div className={styles.panelContent} key={mode}>
          <div className={styles.formBlock}>
            <span className={styles.metricsLabel}>当前形态</span>
            <span className={styles.formValue}>{formLabel}</span>
            {state.status === "transitioning" && (
              <span className={styles.transitionTag}>切换中 / TRANSITIONING</span>
            )}
          </div>

          <dl className={styles.metricsList}>
            <div className={styles.metricRow}>
              <dt className={styles.metricLabel}>结构部件</dt>
              <dd className={`${styles.metricValue} ${styles.mono}`}>
                {SCENE_CONFIG.geometry.branches + SCENE_CONFIG.geometry.roots + 1}
              </dd>
            </div>
            <div className={styles.metricRow}>
              <dt className={styles.metricLabel}>实际点数</dt>
              <dd className={`${styles.metricValue} ${styles.mono}`}>
                {numberFormatter.format(pointCount)}
              </dd>
            </div>

            {mode === "observe" && (
              <>
                <div className={styles.metricRow}>
                  <dt className={styles.metricLabel}>显示形式</dt>
                  <dd className={`${styles.metricValue} ${styles.mono}`}>
                    {state.wireframe ? "WIREFRAME" : "SOLID"}
                  </dd>
                </div>
                <div className={styles.metricRow}>
                  <dt className={styles.metricLabel}>主枝与根</dt>
                  <dd className={`${styles.metricValue} ${styles.mono}`}>
                    {SCENE_CONFIG.geometry.branches} / {SCENE_CONFIG.geometry.roots}
                  </dd>
                </div>
              </>
            )}

            {mode === "particles" && (
              <>
                <div className={styles.metricRow}>
                  <dt className={styles.metricLabel}>点云扩散度</dt>
                  <dd className={`${styles.metricValue} ${styles.mono}`}>
                    {Math.round(state.spread * 100)}%
                  </dd>
                </div>
                <div className={styles.metricRow}>
                  <dt className={styles.metricLabel}>采样来源</dt>
                  <dd className={`${styles.metricValue} ${styles.mono}`}>PART SURFACE</dd>
                </div>
              </>
            )}

            {mode === "scan" && (
              <>
                <div className={styles.scanBlock}>
                  <div className={styles.scanHeader}>
                    <span className={styles.metricLabel}>扫描进度</span>
                    <span className={`${styles.metricValue} ${styles.mono}`}>{scanPercent}%</span>
                  </div>
                  <div
                    className={styles.progressTrack}
                    role="progressbar"
                    aria-label="扫描进度"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={scanPercent}
                  >
                    <div
                      className={styles.progressFill}
                      style={{ "--scan-progress": `${state.scanProgress * 100}%` } as CSSProperties}
                    />
                  </div>
                </div>
                <div className={styles.metricRow}>
                  <dt className={styles.metricLabel}>扫描状态</dt>
                  <dd className={`${styles.metricValue} ${styles.mono}`}>{scanStatusText}</dd>
                </div>
                <div className={styles.metricRow}>
                  <dt className={styles.metricLabel}>扫描速度</dt>
                  <dd className={`${styles.metricValue} ${styles.mono}`}>
                    ×{state.scanSpeed.toFixed(1)}
                  </dd>
                </div>
              </>
            )}

            {mode === "explode" && (
              <>
                <div className={styles.metricRow}>
                  <dt className={styles.metricLabel}>部件展开度</dt>
                  <dd className={`${styles.metricValue} ${styles.mono}`}>
                    {Math.round(state.explodeAmount * 100)}%
                  </dd>
                </div>
                <div className={styles.metricRow}>
                  <dt className={styles.metricLabel}>最大分离距离</dt>
                  <dd className={`${styles.metricValue} ${styles.mono}`}>
                    {(state.explodeAmount * SCENE_CONFIG.explode.distance).toFixed(2)} u
                  </dd>
                </div>
              </>
            )}
          </dl>

          <div className={styles.panelFoot}>
            <span>{meta.label}</span>
            <span className={styles.mono}>{meta.code}</span>
          </div>
        </div>
      )}
    </aside>
  );
}
