/**
 * 文件作用：底部控制条：变脸、描金、巡演、自转与重置视角。
 */

import type { MaskUiState } from "@/types/mask";
import styles from "@/styles/experience.module.css";

export type MaskControlsProps = {
  state: MaskUiState;
  onCycle: () => void;
  onToggleGild: () => void;
  onToggleAutoPlay: () => void;
  onToggleAutoRotate: () => void;
  onResetView: () => void;
};

export function MaskControls({
  state,
  onCycle,
  onToggleGild,
  onToggleAutoPlay,
  onToggleAutoRotate,
  onResetView,
}: MaskControlsProps) {
  return (
    <div className={styles.controls} role="group" aria-label="戏台控制">
      <button
        type="button"
        className={`${styles.controlButton} ${styles.controlPrimary}`}
        onClick={onCycle}
        aria-label="变脸：切换到下一面脸谱"
      >
        变脸 <span className={styles.controlCode}>CHANGE</span>
      </button>
      <button
        type="button"
        className={`${styles.controlButton} ${state.gilded ? styles.controlOn : ""}`}
        onClick={onToggleGild}
        aria-pressed={state.gilded}
      >
        描金 <span className={styles.controlCode}>{state.gilded ? "ON" : "OFF"}</span>
      </button>
      <button
        type="button"
        className={`${styles.controlButton} ${state.autoPlay ? styles.controlOn : ""}`}
        onClick={onToggleAutoPlay}
        aria-pressed={state.autoPlay}
      >
        巡演 <span className={styles.controlCode}>{state.autoPlay ? "ON" : "OFF"}</span>
      </button>
      <button
        type="button"
        className={`${styles.controlButton} ${state.autoRotate ? styles.controlOn : ""}`}
        onClick={onToggleAutoRotate}
        aria-pressed={state.autoRotate}
      >
        自转 <span className={styles.controlCode}>{state.autoRotate ? "ON" : "OFF"}</span>
      </button>
      <button type="button" className={styles.controlButton} onClick={onResetView}>
        重置视角 <span className={styles.controlCode}>RESET</span>
      </button>
    </div>
  );
}
