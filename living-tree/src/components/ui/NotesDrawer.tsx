import { useEffect, useRef } from "react";
import type { LacquerLandscapeStats } from "@/engine/LacquerPaintingEngine";
import { CloseIcon } from "@/components/ui/Icons";
import styles from "@/styles/experience.module.css";

interface NotesDrawerProps {
  open: boolean;
  stats: LacquerLandscapeStats;
  onClose: () => void;
}

const SHORTCUTS = [
  { key: "1 – 3", label: "切换月夜金瀑 / 螺钿玄青 / 黑漆泥金" },
  { key: "Space", label: "启屏：重播大漆山水逐层磨显动画" },
  { key: "W", label: "金光：引动金光扫过金月、飞瀑与松冠" },
  { key: "A", label: "巡展：自动轮展三种传统大漆色韵" },
  { key: "S", label: "存画：导出当前大漆画为 PNG" },
  { key: "H", label: "观屏：隐藏全部控件纯粹观赏整幅画作" },
  { key: "M", label: "声景：开关远瀑流水与古梵钟泛音声景" },
];

export function NotesDrawer({ open, stats, onClose }: NotesDrawerProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeButtonRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={styles.drawerBackdrop}
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        id="tree-notes-drawer"
        className={styles.drawerPanel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-heading"
      >
        <div className={styles.drawerHeader}>
          <h2 id="drawer-heading" className={styles.drawerTitle}>
            题记 · 金月松亭瀑泉图
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            className={styles.drawerClose}
            onClick={onClose}
            aria-label="关闭题记"
          >
            <CloseIcon />
          </button>
        </div>

        <p className={styles.drawerBody}>
          以高清青绿描金中国传统大漆画为核心画布，通过 Three.js + 自定义 GLSL 实时着色器与后期选择性 HDR 辉光管线，在浏览器内实现 2.5D 立体动态漆屏演绎：
          由画作实时提取 Sobel 浮雕法线与金箔金属度遮罩，令推光玄漆与贴金脉纹随展厅光标流转金属光泽；
          双相流场着色器驱动三叠流金飞瀑持续倾泻，配合瀑底升腾金雾、玄漆湖面波光倒影、古松与前景繁花微风摇曳、古亭灯火微明及三种大漆釉彩切换。
        </p>

        <div className={styles.specList} aria-label="画作动态元素统计">
          <div className={styles.specItem}>
            <span className={styles.specVal}>{stats.pineFans}</span>
            <span className={styles.specKey}>青绿描金松针团</span>
          </div>
          <div className={styles.specItem}>
            <span className={styles.specVal}>{stats.waterStreams}</span>
            <span className={styles.specKey}>三叠流金飞瀑丝</span>
          </div>
          <div className={styles.specItem}>
            <span className={styles.specVal}>{stats.blossoms}</span>
            <span className={styles.specKey}>前景描金繁花</span>
          </div>
        </div>

        <div>
          <h3 className={styles.drawerSectionTitle}>键盘快捷键</h3>
          <ul className={styles.shortcutList}>
            {SHORTCUTS.map((item) => (
              <li key={item.key} className={styles.shortcutRow}>
                <span>{item.label}</span>
                <kbd className={styles.kbd}>{item.key}</kbd>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
