/**
 * 文件作用：V2 页面顶部标题、当前状态与操作说明 / 跳过开场入口。
 *
 * 职责：
 * - 显示实验名称与当前模式 / 过渡状态，只更新必要文字。
 * - 开场进行中提供“跳过开场”；始终提供可键盘聚焦的“操作说明”按钮。
 */

import { MODE_META } from "@/config/scene";
import type { SceneMode, TransitionStatus } from "@/types/spatial";
import styles from "@/styles/experience.module.css";

export type ExperienceHeaderProps = {
  activeMode: SceneMode;
  targetMode: SceneMode;
  status: TransitionStatus;
  /** 扫描进行中时让状态指示点呈现缓慢呼吸（减少动态偏好下静止）。 */
  isScanRunning: boolean;
  helpOpen: boolean;
  onOpenHelp: () => void;
  onSkipIntro: () => void;
};

export function ExperienceHeader({
  activeMode,
  targetMode,
  status,
  isScanRunning,
  helpOpen,
  onOpenHelp,
  onSkipIntro,
}: ExperienceHeaderProps) {
  let statusLabel = MODE_META[activeMode].label;
  let statusCode = MODE_META[activeMode].code;
  if (status === "loading") {
    statusLabel = "正在加载";
    statusCode = "LOADING";
  } else if (status === "intro") {
    statusLabel = "开场序列";
    statusCode = "INTRO";
  } else if (status === "transitioning") {
    statusLabel = `切换至 ${MODE_META[targetMode].label}`;
    statusCode = "TRANSITIONING";
  }
  const busy = status === "intro" || status === "transitioning" || isScanRunning;

  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        <span className={styles.brandMark} aria-hidden="true" />
        <div className={styles.brandText}>
          <h1 className={styles.title}>生命树</h1>
          <p className={styles.subtitle}>Tree of Life</p>
        </div>
      </div>

      <div className={styles.headerRight}>
        <div className={styles.statusGroup}>
          <span className={styles.statusLabel}>当前状态 / STATE</span>
          <span className={styles.statusValue}>
            <span
              className={`${styles.statusDot} ${busy ? styles.statusDotActive : ""}`}
              aria-hidden="true"
            />
            <span>{statusLabel}</span>
            <span className={styles.statusCode}>{statusCode}</span>
          </span>
        </div>

        <div className={styles.headerActions}>
          {status === "intro" && (
            <button type="button" className={styles.skipButton} onClick={onSkipIntro}>
              跳过开场 <span className={styles.buttonCode}>SKIP</span>
            </button>
          )}
          <button
            type="button"
            className={styles.helpButton}
            onClick={onOpenHelp}
            aria-haspopup="dialog"
            aria-expanded={helpOpen}
            aria-label="打开操作说明"
          >
            <span className={styles.helpMark} aria-hidden="true">?</span>
            <span className={styles.helpText}>操作说明</span>
          </button>
        </div>
      </div>
    </header>
  );
}
