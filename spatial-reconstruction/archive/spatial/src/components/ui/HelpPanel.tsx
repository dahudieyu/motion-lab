"use client";

/**
 * 文件作用：简短操作说明浮层（可关闭、支持键盘与焦点反馈）。
 *
 * 职责：
 * - 打开时把焦点移到关闭按钮，关闭后把焦点还给之前的元素。
 * - 点击遮罩或关闭按钮关闭；Esc 由 SpatialExperience 的全局键盘监听处理。
 * - 说明四个模式、次级控制和快捷键，不包含无关内容。
 */

import { useEffect, useRef } from "react";
import styles from "@/styles/experience.module.css";

export type HelpPanelProps = {
  open: boolean;
  onClose: () => void;
};

export function HelpPanel({ open, onClose }: HelpPanelProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    return () => {
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className={styles.helpOverlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className={styles.helpPanel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-title"
      >
        <header className={styles.helpHeader}>
          <div>
            <p className={styles.helpCode}>GUIDE / 操作说明</p>
            <h2 id="help-title" className={styles.helpTitle}>
              空间重构交互指南
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            className={styles.helpClose}
            onClick={onClose}
            aria-label="关闭操作说明"
          >
            关闭 <span className={styles.helpCloseKey}>ESC</span>
          </button>
        </header>

        <div className={styles.helpBody}>
          <section className={styles.helpSection}>
            <h3 className={styles.helpSectionTitle}>四个主模式</h3>
            <ul className={styles.helpList}>
              <li><strong>结构观测</strong>：完整实体或线框，可旋转缩放并切换显示形式。</li>
              <li><strong>粒子解析</strong>：实体消隐为表面采样点云，可拖动扩散度滑杆。</li>
              <li><strong>空间扫描</strong>：局部扫描平面穿过模型，逐层显现已识别结构。</li>
              <li><strong>几何解构</strong>：部件按空间顺序向外分离，可拖动展开度滑杆。</li>
            </ul>
          </section>
          <section className={styles.helpSection}>
            <h3 className={styles.helpSectionTitle}>相机与快捷操作</h3>
            <ul className={styles.helpList}>
              <li>移动鼠标拂过树冠，枝叶会随风轻摆。开启减少动态效果时会停用跟随。</li>
              <li>连续演示会依次切换四个模式，点击模式或底部控制即可退出。</li>
              <li>拖动旋转视角，滚轮或双指缩放；所有模式保持同一观察对象。</li>
              <li>数字键 <kbd>1</kbd>–<kbd>4</kbd> 切换模式，<kbd>R</kbd> 复位，<kbd>Esc</kbd> 关闭本说明。</li>
              <li>自动旋转可随时开关；停止时不会跳回默认角度。</li>
              <li>“重置视角”平滑恢复默认相机；“复位”取消当前操作并回到完整实体观测。</li>
            </ul>
          </section>
          <section className={styles.helpSection}>
            <h3 className={styles.helpSectionTitle}>扫描控制</h3>
            <ul className={styles.helpList}>
              <li>扫描中可暂停 / 继续，进度与数值冻结在同一位置；重扫会从起点重新执行。</li>
              <li>扫描速度滑杆会即时影响正在运行的扫描时间轴。</li>
            </ul>
          </section>
        </div>
      </section>
    </div>
  );
}
