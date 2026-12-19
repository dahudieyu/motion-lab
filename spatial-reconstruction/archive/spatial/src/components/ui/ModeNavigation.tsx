/**
 * 文件作用：左侧四个主模式指令按钮（结构观测 / 粒子解析 / 空间扫描 / 几何解构）。
 *
 * 职责：
 * - 作为主要交互入口，清晰展示四个模式及当前目标选择。
 * - 点击发出 requestMode 请求；过渡中仍可点击其他模式打断旧过渡。
 * - 选中态不仅靠颜色，还通过实心标记、边框与文字反色共同区分。
 */

import { MODE_META, MODE_ORDER } from "@/config/scene";
import type { SceneMode, TransitionStatus } from "@/types/spatial";
import styles from "@/styles/experience.module.css";

export type ModeNavigationProps = {
  activeMode: SceneMode;
  targetMode: SceneMode;
  status: TransitionStatus;
  onSelect: (mode: SceneMode) => void;
};

export function ModeNavigation({ activeMode, targetMode, status, onSelect }: ModeNavigationProps) {
  return (
    <aside className={styles.modePanel} aria-label="交互指令">
      <p className={styles.panelLabel}>MODE　/　模式</p>
      <div className={styles.modeList} role="group" aria-label="主模式切换">
        {MODE_ORDER.map((mode, index) => {
          const meta = MODE_META[mode];
          const selected = mode === targetMode;
          const stable = selected && mode === activeMode && status === "ready";
          return (
            <button
              key={mode}
              type="button"
              className={`${styles.modeButton} ${selected ? styles.modeButtonSelected : ""} ${stable ? styles.modeButtonStable : ""}`}
              aria-pressed={selected}
              aria-label={`切换到${meta.label}模式，快捷键 ${index + 1}`}
              onClick={() => onSelect(mode)}
            >
              <span className={styles.modeMarker} aria-hidden="true" />
              <span className={styles.modeText}>
                <span className={styles.modeName}>{meta.label}</span>
                <span className={styles.modeCode}>{meta.code}</span>
                <span className={styles.modeDesc}>{meta.description}</span>
              </span>
              <span className={styles.modeKey} aria-hidden="true">
                0{index + 1}
              </span>
            </button>
          );
        })}
      </div>
      <p className={styles.modeHint}>
        点击模式或按数字键 1–4 切换；过渡中可直接打断。
      </p>
    </aside>
  );
}
