/**
 * 文件作用：顶部标题区：戏台印记、主题标题、当前状态与跳过开场 / 题记入口。
 */

import type { MaskPhase } from "@/types/mask";
import styles from "@/styles/experience.module.css";

export type MaskHeaderProps = {
  phase: MaskPhase;
  aboutOpen: boolean;
  onSkipIntro: () => void;
  onToggleAbout: () => void;
};

const PHASE_TEXT: Record<MaskPhase, string> = {
  loading: "候场",
  intro: "入戏",
  idle: "观相",
  changing: "变脸",
};

export function MaskHeader({ phase, aboutOpen, onSkipIntro, onToggleAbout }: MaskHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        <span className={styles.seal} aria-hidden="true">
          千面
        </span>
        <div className={styles.brandText}>
          <div className={styles.brandTitleRow}>
            <h1 className={styles.title}>千面</h1>
            <span className={styles.titleEn}>QIAN MIAN</span>
          </div>
          <p className={styles.subtitle}>中国古代戏曲面具 · 数字戏台</p>
        </div>
      </div>

      <div className={styles.headerRight}>
        <span className={styles.phase}>
          <span className={`${styles.phaseDot} ${phase !== "idle" ? styles.phaseDotActive : ""}`} aria-hidden="true" />
          <span>{PHASE_TEXT[phase]}</span>
        </span>
        {phase === "intro" && (
          <button type="button" className={styles.ghostButton} onClick={onSkipIntro}>
            跳过入戏
          </button>
        )}
        <button
          type="button"
          className={styles.ghostButton}
          onClick={onToggleAbout}
          aria-expanded={aboutOpen}
          aria-haspopup="dialog"
        >
          题记
        </button>
      </div>
    </header>
  );
}
