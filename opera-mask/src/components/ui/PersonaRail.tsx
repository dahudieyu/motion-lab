/**
 * 文件作用：左侧四面脸谱选择栏（赤 / 墨 / 金 / 霜）。
 */

import type { CSSProperties } from "react";
import { MASK_LIST } from "@/config/masks";
import type { MaskId, MaskPhase } from "@/types/mask";
import styles from "@/styles/experience.module.css";

export type PersonaRailProps = {
  selectedId: MaskId;
  phase: MaskPhase;
  onSelect: (id: MaskId) => void;
};

const ORDER_LABEL = ["其一", "其二", "其三", "其四"] as const;

export function PersonaRail({ selectedId, phase, onSelect }: PersonaRailProps) {
  return (
    <nav className={styles.personaRail} aria-label="选择脸谱">
      <p className={styles.railLabel}>选相 / SELECT</p>
      <div className={styles.personaList} role="group" aria-label="四面脸谱">
        {MASK_LIST.map((meta) => {
          const active = meta.id === selectedId;
          return (
            <button
              key={meta.id}
              type="button"
              className={`${styles.persona} ${active ? styles.personaActive : ""}`}
              style={{ "--persona": meta.colors.ui } as CSSProperties}
              aria-pressed={active}
              aria-label={`第${ORDER_LABEL[meta.order]}面：${meta.surname} · ${meta.name}（${meta.code}）`}
              onClick={() => onSelect(meta.id)}
            >
              <span className={styles.personaOrder}>{ORDER_LABEL[meta.order]}</span>
              <span className={styles.personaSeal}>{meta.surname}</span>
              <span className={styles.personaName}>{meta.name}</span>
              <span className={styles.personaCode}>{meta.code}</span>
              {active && phase === "changing" && (
                <span className={styles.personaChanging} aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
