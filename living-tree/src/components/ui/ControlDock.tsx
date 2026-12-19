import type { CSSProperties } from "react";
import { MOOD_ORDER, SCENE_MOODS } from "@/config/lacquer";
import type { SceneMoodId } from "@/types/lacquer";
import {
  CycleIcon,
  DownloadIcon,
  HaloPulseIcon,
  RevealIcon,
} from "@/components/ui/Icons";
import styles from "@/styles/experience.module.css";

interface ControlDockProps {
  moodId: SceneMoodId;
  progress: number;
  isRevealing: boolean;
  autoCycle: boolean;
  onSelectMood: (mood: SceneMoodId) => void;
  onScrubProgress: (value: number) => void;
  onReplayReveal: () => void;
  onPulse: () => void;
  onToggleAutoCycle: () => void;
  onExportPNG: () => void;
}

export function ControlDock({
  moodId,
  progress,
  isRevealing,
  autoCycle,
  onSelectMood,
  onScrubProgress,
  onReplayReveal,
  onPulse,
  onToggleAutoCycle,
  onExportPNG,
}: ControlDockProps) {
  const percent = Math.round(progress * 100);
  const sliderStyle = { "--progress": `${percent}%` } as CSSProperties;

  return (
    <div className={styles.bottomArea}>
      <div
        className={styles.controlDock}
        style={{ width: "min(760px, 96%)", padding: "9px 14px 10px", gap: "8px" }}
      >
        <div className={styles.scrubberRow}>
          <label className={styles.scrubberLabel} htmlFor="lacquer-scrubber">
            启屏
          </label>
          <input
            id="lacquer-scrubber"
            type="range"
            min={0}
            max={100}
            step={1}
            value={percent}
            style={sliderStyle}
            className={styles.rangeInput}
            aria-label="漆屏逐层显影进度"
            onChange={(e) => onScrubProgress(Number(e.target.value) / 100)}
          />
          <span className={styles.scrubberValue}>{percent}%</span>
        </div>

        <div className={styles.actionRow} style={{ flexWrap: "nowrap", gap: "6px" }}>
          <div className={styles.actionGroup} role="group" aria-label="漆画色系" style={{ flexWrap: "nowrap", gap: "5px" }}>
            {MOOD_ORDER.map((id, idx) => {
              const m = SCENE_MOODS[id];
              const active = id === moodId;
              return (
                <button
                  key={id}
                  type="button"
                  className={`${styles.dockButton} ${active ? styles.dockButtonActive : ""}`}
                  onClick={() => onSelectMood(id)}
                  aria-pressed={active}
                  title={`${m.name} (${idx + 1})`}
                  style={{ padding: "0 10px 0 7px", height: "30px", fontSize: "0.78rem", whiteSpace: "nowrap" }}
                >
                  <span
                    style={{
                      width: "12px",
                      height: "12px",
                      borderRadius: "50%",
                      backgroundColor: m.swatch,
                      border: `1.5px solid ${m.swatchRim}`,
                      flexShrink: 0,
                    }}
                    aria-hidden="true"
                  />
                  <span>{m.name}</span>
                </button>
              );
            })}
          </div>

          <div className={styles.actionGroup} style={{ flexWrap: "nowrap", gap: "5px" }}>
            <button
              type="button"
              className={`${styles.dockButton} ${isRevealing ? styles.dockButtonActive : ""}`}
              onClick={onReplayReveal}
              title="重播漆屏逐层显影 (Space)"
              style={{ height: "30px", padding: "0 10px", fontSize: "0.78rem", whiteSpace: "nowrap" }}
            >
              <RevealIcon />
              <span>启屏</span>
            </button>

            <button
              type="button"
              className={styles.dockButton}
              onClick={onPulse}
              title="金光渡月与松风拂动 (W)"
              style={{ height: "30px", padding: "0 10px", fontSize: "0.78rem", whiteSpace: "nowrap" }}
            >
              <HaloPulseIcon />
              <span>金光</span>
            </button>

            <button
              type="button"
              className={`${styles.dockButton} ${autoCycle ? styles.dockButtonActive : ""}`}
              onClick={onToggleAutoCycle}
              aria-pressed={autoCycle}
              title="自动巡赏三种大漆色韵 (A)"
              style={{ height: "30px", padding: "0 10px", fontSize: "0.78rem", whiteSpace: "nowrap" }}
            >
              <CycleIcon />
              <span>巡展</span>
            </button>

            <button
              type="button"
              className={styles.dockButton}
              onClick={onExportPNG}
              title="导出当前动态大漆画为 PNG (S)"
              style={{ height: "30px", padding: "0 10px", fontSize: "0.78rem", whiteSpace: "nowrap" }}
            >
              <DownloadIcon />
              <span>存画</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
