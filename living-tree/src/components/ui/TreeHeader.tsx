import type { RefObject } from "react";
import { SCENE_MOODS } from "@/config/lacquer";
import type { SceneMoodId } from "@/types/lacquer";
import { NotesIcon, SoundOffIcon, SoundOnIcon, ZenIcon } from "@/components/ui/Icons";
import styles from "@/styles/experience.module.css";

interface TreeHeaderProps {
  moodId: SceneMoodId;
  soundEnabled: boolean;
  notesOpen: boolean;
  notesButtonRef: RefObject<HTMLButtonElement | null>;
  onToggleSound: () => void;
  onToggleZen: () => void;
  onToggleNotes: () => void;
}

export function TreeHeader({
  moodId,
  soundEnabled,
  notesOpen,
  notesButtonRef,
  onToggleSound,
  onToggleZen,
  onToggleNotes,
}: TreeHeaderProps) {
  const palette = SCENE_MOODS[moodId];

  return (
    <header className={styles.topBar}>
      <div className={styles.brandBlock} style={{ padding: "8px 14px 10px" }}>
        <div className={styles.titleRow}>
          <h1 className={styles.title} style={{ fontSize: "clamp(1.4rem, 2.2vw, 1.95rem)" }}>
            金月松亭瀑泉图
          </h1>
          <span className={styles.titleLatin} style={{ fontSize: "0.84rem" }}>
            Urushi Lacquer
          </span>
        </div>
        <p className={styles.verse} style={{ marginTop: "6px", fontSize: "0.82rem" }}>
          <span className={styles.seasonTag}>{palette.name}</span>
          <span className={styles.verseDot} aria-hidden="true" />
          <span>{palette.verse}</span>
        </p>
      </div>

      <div className={styles.utilityActions}>
        <button
          type="button"
          className={`${styles.iconAction} ${soundEnabled ? styles.iconActionActive : ""}`}
          onClick={onToggleSound}
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? "关闭泉钟声景" : "开启泉钟声景"}
          title="泉钟声景 (M)"
        >
          {soundEnabled ? <SoundOnIcon /> : <SoundOffIcon />}
          <span className={styles.iconActionLabel}>声景</span>
        </button>

        <button
          type="button"
          className={styles.iconAction}
          onClick={onToggleZen}
          aria-label="进入纯屏欣赏模式"
          title="纯屏模式 (H)"
        >
          <ZenIcon />
          <span className={styles.iconActionLabel}>观屏</span>
        </button>

        <button
          ref={notesButtonRef}
          type="button"
          className={`${styles.iconAction} ${notesOpen ? styles.iconActionActive : ""}`}
          onClick={onToggleNotes}
          aria-expanded={notesOpen}
          aria-controls="tree-notes-drawer"
          aria-label="打开漆艺题记与快捷键"
          title="题记 (?)"
        >
          <NotesIcon />
          <span className={styles.iconActionLabel}>题记</span>
        </button>
      </div>
    </header>
  );
}
