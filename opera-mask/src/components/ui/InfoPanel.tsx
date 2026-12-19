/**
 * 文件作用：右侧当前脸谱的角色题签：名称、题词、纹样特征与色谱。
 */

import { MASK_META } from "@/config/masks";
import type { MaskId, MaskPhase } from "@/types/mask";
import styles from "@/styles/experience.module.css";

export type InfoPanelProps = {
  selectedId: MaskId;
  phase: MaskPhase;
};

export function InfoPanel({ selectedId, phase }: InfoPanelProps) {
  const meta = MASK_META[selectedId];
  const swatches = [
    { name: meta.swatchNames[0], color: meta.paint.base },
    { name: meta.swatchNames[1], color: meta.paint.secondary },
    { name: meta.swatchNames[2], color: meta.id === "jin" ? meta.paint.accent : meta.paint.gold },
    { name: meta.swatchNames[3], color: meta.paint.line },
  ];

  return (
    <aside className={styles.infoPanel} aria-label="当前脸谱题签" aria-live="polite">
      <div className={styles.infoInner} key={selectedId}>
        <p className={styles.infoCode}>
          NO.0{meta.order + 1} · {meta.code} / {meta.english}
        </p>
        <h2 className={styles.infoTitle}>
          <span className={styles.infoSurname}>{meta.surname}</span>
          <span className={styles.infoDot} aria-hidden="true">·</span>
          <span className={styles.infoName}>{meta.name}</span>
        </h2>
        <p className={styles.infoVerse}>{meta.verse}</p>

        <div className={styles.infoSection}>
          <p className={styles.infoLabel}>纹样 / MOTIFS</p>
          <ul className={styles.traitList}>
            {meta.traits.map((trait) => (
              <li key={trait}>{trait}</li>
            ))}
          </ul>
        </div>

        <div className={styles.infoSection}>
          <p className={styles.infoLabel}>色谱 / PALETTE</p>
          <ul className={styles.swatches}>
            {swatches.map((swatch) => (
              <li key={swatch.name} className={styles.swatch}>
                <span className={styles.swatchChip} style={{ background: swatch.color }} aria-hidden="true" />
                <span>{swatch.name}</span>
              </li>
            ))}
          </ul>
        </div>

        {phase === "changing" && (
          <p className={styles.infoChanging}>变脸中 · CHANGING FACE</p>
        )}
      </div>
    </aside>
  );
}
