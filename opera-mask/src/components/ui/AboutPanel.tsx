"use client";

/**
 * 文件作用：题记浮层：说明作品主题、四面原创脸谱与操作方式。
 */

import { useEffect, useRef } from "react";
import styles from "@/styles/experience.module.css";

export type AboutPanelProps = {
  open: boolean;
  onClose: () => void;
};

export function AboutPanel({ open, onClose }: AboutPanelProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    return () => previous?.focus?.();
  }, [open]);

  if (!open) return null;

  return (
    <div
      className={styles.aboutOverlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className={styles.aboutPanel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-title"
      >
        <header className={styles.aboutHeader}>
          <div>
            <p className={styles.aboutCode}>题记 / NOTE</p>
            <h2 id="about-title" className={styles.aboutTitle}>
              一纸脸谱，千般面目
            </h2>
          </div>
          <button ref={closeRef} type="button" className={styles.aboutClose} onClick={onClose}>
            关闭 <span aria-hidden="true">ESC</span>
          </button>
        </header>
        <div className={styles.aboutBody}>
          <p>
            「千面」以中国古代戏曲脸谱为灵感，用 Three.js 参数曲面、程序化 Canvas 脸谱绘制与
            GSAP 过渡时间轴，在浏览器中实时生成一座数字戏台。四面脸谱均为原创设计。
          </p>
          <ul>
            <li><strong>赤 · 忠义</strong>：朱砂罩面，火焰额纹与丹凤吊眼。</li>
            <li><strong>墨 · 刚正</strong>：玄墨底色，白眉入鬓与额月金纹。</li>
            <li><strong>金 · 神威</strong>：泥金罩面，三目神纹与青绿云纹。</li>
            <li><strong>霜 · 机谋</strong>：霜粉底色，剑眉斜飞与面裂暗纹。</li>
          </ul>
          <p className={styles.aboutKeys}>
            操作：点击左侧选相或按 <kbd>1</kbd>–<kbd>4</kbd>；<kbd>空格</kbd> 变脸；
            <kbd>G</kbd> 描金；<kbd>A</kbd> 巡演；<kbd>O</kbd> 自转；<kbd>R</kbd> 重置视角；
            拖动旋转、滚轮或双指缩放观察面具。
          </p>
        </div>
      </section>
    </div>
  );
}
